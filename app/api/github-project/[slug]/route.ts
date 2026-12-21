import { NextRequest, NextResponse } from 'next/server';
import { getProjectData, isValidRepoSlug, type ProjectDetails } from '@/lib/github';

const CACHE_TTL_MS = 3_600_000;
const MAX_CACHE_ENTRIES = 100;

const projectDetailCache = new Map<string, { expires: number; project: ProjectDetails }>();

export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ slug: string }> }
) {
    const { slug } = await params;

    if (!isValidRepoSlug(slug)) {
        return NextResponse.json({ error: 'Invalid project slug' }, { status: 400 });
    }

    const cacheKey = slug.toLowerCase();
    const now = Date.now();
    const cached = projectDetailCache.get(cacheKey);
    if (cached && cached.expires > now) {
        return NextResponse.json(
            { project: cached.project },
            {
                headers: {
                    'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
                },
            }
        );
    }

    try {
        const project = await getProjectData(slug);
        if (!project) {
            return NextResponse.json({ error: 'Project not found' }, { status: 404 });
        }

        if (projectDetailCache.size >= MAX_CACHE_ENTRIES) {
            for (const [key, entry] of projectDetailCache.entries()) {
                if (entry.expires <= now) {
                    projectDetailCache.delete(key);
                }
            }
            while (projectDetailCache.size >= MAX_CACHE_ENTRIES) {
                const oldestKey = projectDetailCache.keys().next().value;
                if (oldestKey === undefined) break;
                projectDetailCache.delete(oldestKey);
            }
        }

        projectDetailCache.set(cacheKey, {
            expires: now + CACHE_TTL_MS,
            project,
        });

        return NextResponse.json(
            { project },
            {
                headers: {
                    'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
                },
            }
        );
    } catch (error) {
        console.error('Error serving project details:', error);
        return NextResponse.json({ error: 'Project details unavailable' }, { status: 503 });
    }
}
