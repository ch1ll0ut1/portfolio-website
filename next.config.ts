import type { NextConfig } from 'next';
import { withBotId } from 'botid/next/config';
import { assertLegalNoticeFilled } from './config/legalNotice/provider';
import { GERMAN_LIVE, LEGAL_NOTICE_LIVE } from './config/launch';
import { siteConfig } from './config/site';
import { germanFallbackRewrites, germanRedirects } from './lib/i18n/languageRoutes';
import { groupedImageRewrites } from './lib/og/groupedImageRewrites';
import { CSP_HEADER_NAME, LOCAL_HOST_CONDITION, buildContentSecurityPolicy } from './lib/contentSecurityPolicy';

/*
 * The live site must never show a legal notice with placeholders, so a
 * production deployment's build stops here while one is left. Previews and
 * local builds go on and show them, marked. While the legal notice is switched
 * off (config/launch.json), nothing shows it, so nothing stops.
 */
assertLegalNoticeFilled({ live: LEGAL_NOTICE_LIVE });

const dev = process.env.NODE_ENV !== 'production';
/** Read at build time: each Vercel deployment builds on its own. */
const preview = process.env.VERCEL_ENV === 'preview';

/**
 * Sent with every response. Static pages keep their CSP this way too: headers
 * from config are attached at the edge, not rendered into the page. The policy
 * and its trade-offs live in lib/contentSecurityPolicy.ts.
 *
 * Built twice, as two static policies: a request to a local host (a production
 * build run on a laptop) gets the one without `upgrade-insecure-requests`.
 * A preview deployment's build adds the Vercel Toolbar's sources to both.
 */
const securityHeaders = (local: boolean) => [
    {
        key: CSP_HEADER_NAME,
        value: buildContentSecurityPolicy({ dev, local, preview }),
    },
    // Never let the browser guess a content type from the bytes.
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    // Full URL to this origin, only the origin to others, nothing on downgrade.
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    // The site uses none of these, so no embedded script may ask for them either.
    {
        key: 'Permissions-Policy',
        value: [
            'accelerometer=()',
            'autoplay=()',
            'browsing-topics=()',
            'camera=()',
            'display-capture=()',
            'geolocation=()',
            'gyroscope=()',
            'magnetometer=()',
            'microphone=()',
            'payment=()',
            'usb=()',
        ].join(', '),
    },
    // Nothing on the site is meant to be framed. The CSP's `frame-ancestors
    // 'none'` says the same; this covers browsers that predate it.
    { key: 'X-Frame-Options', value: 'DENY' },
    // Two years, matching what Vercel sends on its own domains. Without
    // `includeSubDomains`/`preload`: those commit every subdomain to HTTPS for
    // good, which is a decision to take on purpose, not by default.
    { key: 'Strict-Transport-Security', value: 'max-age=63072000' },
];

/**
 * The project's own Vercel domain. It serves the same build as the apex, so
 * every request to it is sent on to the canonical origin rather than leaving
 * search engines a second copy of each page to choose from.
 */
const VERCEL_PROJECT_HOST = 'stefan-knoch-portfolio.vercel.app';

const nextConfig: NextConfig = {
    poweredByHeader: false,
    compress: true,
    reactStrictMode: true,
    experimental: {
        // app/global-not-found.tsx: with a root layout per language there is
        // no single layout to wrap the 404 of an unmatched URL in.
        globalNotFound: true,
    },
    images: {
        // AVIF first: noticeably smaller than WebP for the flat blog artwork.
        formats: ['image/avif', 'image/webp'],
        // Keep optimized variants for a month instead of 60 seconds. Blog art
        // does not change in place; replaced artwork gets a new file name.
        minimumCacheTTL: 2678400,
    },
    async redirects() {
        return [
            // First, so a `/de` URL on the project domain is moved to the
            // canonical origin before the German rules below see it.
            {
                source: '/:path*',
                has: [{ type: 'host', value: VERCEL_PROJECT_HOST.replaceAll('.', '\\.') }],
                destination: `${siteConfig.url}/:path*`,
                permanent: true,
            },
            ...germanRedirects(GERMAN_LIVE),
        ];
    },
    async rewrites() {
        return {
            beforeFiles: [],
            // The English share cards' URLs from before the `(en)` route group;
            // see lib/og/groupedImageRewrites.ts.
            afterFiles: groupedImageRewrites(),
            fallback: germanFallbackRewrites(GERMAN_LIVE),
        };
    },
    async headers() {
        return [
            {
                source: '/:path*',
                missing: [LOCAL_HOST_CONDITION],
                headers: securityHeaders(false),
            },
            {
                source: '/:path*',
                has: [LOCAL_HOST_CONDITION],
                headers: securityHeaders(true),
            },
        ];
    },
};

/*
 * BotID adds two rewrites that proxy its challenge script and API through
 * this origin (so the CSP's `'self'` already covers them, and ad blockers do
 * not), and a header rule for that proxied path. Its rule comes after the
 * ones above, so on that one path its `frame-ancestors 'self'` CSP and
 * `X-Frame-Options: SAMEORIGIN` replace the site's: the challenge may frame
 * its own page on this origin. See instrumentation-client.ts.
 */
export default withBotId(nextConfig);
