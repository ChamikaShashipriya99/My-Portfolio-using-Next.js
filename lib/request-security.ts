import { NextResponse } from 'next/server';

const REDIS_TIMEOUT_MS = 1_500;

const BASE_ALLOWED_ORIGINS = [
    'https://chamikashashipriya.dev',
    'https://www.chamikashashipriya.dev',
    'https://chamika-shashipriya.vercel.app',
];

export function noStoreJson(body: unknown, init?: ResponseInit) {
    const headers = new Headers(init?.headers);
    headers.set('Cache-Control', 'no-store');
    return NextResponse.json(body, { ...init, headers });
}

function getAllowedOrigins(): Set<string> {
    const allowed = new Set<string>(BASE_ALLOWED_ORIGINS);
    if (process.env.VERCEL_URL) {
        allowed.add(`https://${process.env.VERCEL_URL}`);
    }
    if (process.env.VERCEL_BRANCH_URL) {
        allowed.add(`https://${process.env.VERCEL_BRANCH_URL}`);
    }
    for (const envVar of [process.env.ALLOWED_ORIGINS, process.env.ALLOWED_CHAT_ORIGINS]) {
        if (!envVar) continue;
        for (const entry of envVar.split(',')) {
            const trimmed = entry.trim();
            if (trimmed) allowed.add(trimmed);
        }
    }
    return allowed;
}

function isLocalhostOrigin(origin: string): boolean {
    return /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
}

export function isAllowedOrigin(req: Request): boolean {
    if (req.headers.get('sec-fetch-site')?.toLowerCase() === 'cross-site') {
        return false;
    }

    const originHeader = req.headers.get('origin')?.trim();
    const refererHeader = req.headers.get('referer')?.trim();

    let requestOrigin: string | null = null;
    if (originHeader) {
        try {
            requestOrigin = new URL(originHeader).origin;
        } catch {
            return false;
        }
    } else if (refererHeader) {
        try {
            requestOrigin = new URL(refererHeader).origin;
        } catch {
            return false;
        }
    }

    const isVercel = process.env.VERCEL === '1';
    if (!requestOrigin) {
        return !isVercel;
    }

    if (!isVercel && isLocalhostOrigin(requestOrigin)) {
        return true;
    }

    return getAllowedOrigins().has(requestOrigin);
}

export function getClientIp(req: Request): string {
    const vercelIp = req.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim();
    const realIp = req.headers.get('x-real-ip')?.trim();
    const forwarded = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
    const raw = vercelIp || realIp || forwarded || 'anonymous';
    return raw.slice(0, 64);
}

export interface RateLimiterOptions {
    prefix: string;
    burstLimit: number;
    burstWindowMs: number;
    windowLimit: number;
    windowMs: number;
    maxTrackedIps?: number;
}

export type RateLimitResult =
    | { allowed: true }
    | { allowed: false; retryAfter: number };

export function createRateLimiter(options: RateLimiterOptions) {
    const {
        prefix,
        burstLimit,
        burstWindowMs,
        windowLimit,
        windowMs,
        maxTrackedIps = 1000,
    } = options;

    const burstWindowSec = Math.max(1, Math.floor(burstWindowMs / 1000));
    const windowSec = Math.max(1, Math.floor(windowMs / 1000));
    const ipBuckets = new Map<string, number[]>();

    function checkInMemory(ip: string): RateLimitResult {
        const now = Date.now();
        const cutoff = now - windowMs;

        if (ipBuckets.size >= maxTrackedIps && !ipBuckets.has(ip)) {
            for (const [key, timestamps] of ipBuckets.entries()) {
                const recent = timestamps.filter((t) => t > cutoff);
                if (recent.length === 0) {
                    ipBuckets.delete(key);
                } else {
                    ipBuckets.set(key, recent);
                }
            }
            while (ipBuckets.size >= maxTrackedIps) {
                const oldestKey = ipBuckets.keys().next().value;
                if (oldestKey === undefined) break;
                ipBuckets.delete(oldestKey);
            }
        }

        const recent = (ipBuckets.get(ip) ?? []).filter((t) => t > cutoff);
        const burstCutoff = now - burstWindowMs;
        const burst = recent.filter((t) => t > burstCutoff);

        if (burst.length >= burstLimit) {
            const retryAfter = Math.max(1, Math.ceil((burst[0] + burstWindowMs - now) / 1000));
            ipBuckets.set(ip, recent);
            return { allowed: false, retryAfter };
        }

        if (recent.length >= windowLimit) {
            const retryAfter = Math.max(1, Math.ceil((recent[0] + windowMs - now) / 1000));
            ipBuckets.set(ip, recent);
            return { allowed: false, retryAfter };
        }

        recent.push(now);
        ipBuckets.set(ip, recent);
        return { allowed: true };
    }

    async function check(ip: string): Promise<RateLimitResult> {
        const redisUrl = process.env.UPSTASH_REDIS_REST_URL?.replace(/\/$/, '');
        const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;

        if (redisUrl && redisToken) {
            try {
                const burstKey = `${prefix}:rl:burst:${ip}`;
                const windowKey = `${prefix}:rl:win:${ip}`;
                const res = await fetch(`${redisUrl}/pipeline`, {
                    method: 'POST',
                    headers: {
                        Authorization: `Bearer ${redisToken}`,
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify([
                        ['INCR', burstKey],
                        ['EXPIRE', burstKey, String(burstWindowSec), 'NX'],
                        ['INCR', windowKey],
                        ['EXPIRE', windowKey, String(windowSec), 'NX'],
                        ['TTL', burstKey],
                        ['TTL', windowKey],
                    ]),
                    signal: AbortSignal.timeout(REDIS_TIMEOUT_MS),
                });

                if (res.ok) {
                    const payload = (await res.json()) as Array<{ result?: number }>;
                    const burstCount = Number(payload?.[0]?.result ?? 0);
                    const windowCount = Number(payload?.[2]?.result ?? 0);
                    const burstTtl = Math.max(1, Number(payload?.[4]?.result ?? burstWindowSec));
                    const windowTtl = Math.max(1, Number(payload?.[5]?.result ?? windowSec));

                    if (burstCount > burstLimit) {
                        return { allowed: false, retryAfter: burstTtl };
                    }
                    if (windowCount > windowLimit) {
                        return { allowed: false, retryAfter: windowTtl };
                    }
                    return { allowed: true };
                }
            } catch (err) {
                console.error(`Upstash rate limit (${prefix}) unavailable, falling back to in-memory:`, err);
            }
        }

        return checkInMemory(ip);
    }

    return { check };
}
