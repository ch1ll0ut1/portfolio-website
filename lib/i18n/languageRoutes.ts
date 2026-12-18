/**
 * The German half of next.config.ts's routing, which follows the launch
 * switch (`GERMAN_LIVE` in config/launch.ts).
 */

import { DE_SEGMENTS, GERMAN_NOT_FOUND_PATH } from './paths';

interface Route {
    source: string;
    destination: string;
}

interface Redirect extends Route {
    permanent: boolean;
}

/**
 * While German is off, every `/de` URL goes to its English twin, the way
 * `twinPath` maps it: a German first segment first (`/de/leistungen/...` to
 * `/services/...`), then the rest with only `/de` dropped. Covers the pages,
 * the feed, share images and prefetches alike. Temporary (307), since German
 * comes back. `/de` itself has its own rule: the catch-all would leave it an
 * empty path.
 */
export const germanRedirects = (german: boolean): Redirect[] => german
    ? []
    : [
        ...Object.entries(DE_SEGMENTS).map(([en, de]) => ({ source: `/de/${de}/:path*`, destination: `/${en}/:path*`, permanent: false })),
        { source: '/de', destination: '/', permanent: false },
        { source: '/de/:path+', destination: '/:path+', permanent: false },
    ];

/**
 * Checked only once no page or dynamic route matched: an unknown German path
 * gets the German 404, from one static page, instead of the English global
 * one. See app/de/nicht-gefunden/page.tsx. Not needed while German is off:
 * the redirects above take every `/de` path first.
 */
export const germanFallbackRewrites = (german: boolean): Route[] => german
    ? [{ source: '/de/:path+', destination: GERMAN_NOT_FOUND_PATH }]
    : [];
