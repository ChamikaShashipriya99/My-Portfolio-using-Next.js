/** @type {import('next').NextConfig} */
const isProd = process.env.NODE_ENV === 'production';
const isPreview = process.env.VERCEL_ENV === 'preview';
const isVercel = process.env.VERCEL === '1';

const scriptSrc = [
    "'self'",
    "'unsafe-inline'",
    ...(isProd ? [] : ["'unsafe-eval'"]),
    'https://www.clarity.ms',
    'https://scripts.clarity.ms',
    ...(isPreview ? ['https://vercel.live'] : []),
].join(' ');

const styleSrc = [
    "'self'",
    "'unsafe-inline'",
    ...(isPreview ? ['https://vercel.live'] : []),
].join(' ');

const imgSrc = [
    "'self'",
    'data:',
    'blob:',
    'https://raw.githubusercontent.com',
    'https://opengraph.githubassets.com',
    'https://avatars.githubusercontent.com',
    'https://user-images.githubusercontent.com',
    'https://camo.githubusercontent.com',
    'https://github.com',
    'https://img.shields.io',
    'https://c.clarity.ms',
    'https://c.bing.com',
    ...(isPreview ? ['https://vercel.live', 'https://vercel.com'] : []),
].join(' ');

const fontSrc = [
    "'self'",
    'data:',
    ...(isPreview ? ['https://vercel.live', 'https://assets.vercel.com'] : []),
].join(' ');

const connectSrc = [
    "'self'",
    'https://*.clarity.ms',
    ...(isPreview ? ['https://vercel.live', 'wss://ws-us3.pusher.com'] : []),
].join(' ');

const frameSrc = isPreview ? 'https://vercel.live' : "'none'";

const contentSecurityPolicy = [
    "default-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    `script-src ${scriptSrc}`,
    `style-src ${styleSrc}`,
    `img-src ${imgSrc}`,
    `font-src ${fontSrc}`,
    `connect-src ${connectSrc}`,
    `frame-src ${frameSrc}`,
    ...(isVercel ? ['upgrade-insecure-requests'] : []),
].join('; ');

const securityHeaders = [
    { key: 'Content-Security-Policy', value: contentSecurityPolicy },
    { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()' },
    { key: 'X-DNS-Prefetch-Control', value: 'on' },
];

const nextConfig = {
    transpilePackages: ['three'],
    poweredByHeader: false,
    images: {
        formats: ['image/webp'],
        remotePatterns: [
            { protocol: 'https', hostname: 'raw.githubusercontent.com', pathname: '/ChamikaShashipriya99/**' },
            { protocol: 'https', hostname: 'opengraph.githubassets.com', pathname: '/**' },
        ],
    },
    async headers() {
        return [
            {
                source: '/(.*)',
                headers: securityHeaders,
            },
        ];
    },
};

module.exports = nextConfig;
