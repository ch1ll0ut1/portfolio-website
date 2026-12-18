/**
 * Tests for the redirects, flags and legal-notice guard call in `next.config.ts`.
 * The security headers are covered beside the policy, in
 * lib/contentSecurityPolicy.test.ts; what the guard checks, in
 * config/legalNotice/legalNotice.test.ts.
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import { siteConfig } from './config/site';
import nextConfig from './next.config';

const launch = vi.hoisted(() => ({ german: true, legalNotice: true }));
const guard = vi.hoisted(() => vi.fn());

vi.mock('@/config/launch', () => ({
    get GERMAN_LIVE() {
        return launch.german;
    },
    get LEGAL_NOTICE_LIVE() {
        return launch.legalNotice;
    },
}));

vi.mock('./config/legalNotice/provider', async importOriginal => ({
    ...await importOriginal<typeof import('./config/legalNotice/provider')>(),
    assertLegalNoticeFilled: guard,
}));

/** The redirect rules whose host condition matches `host`. */
const redirectsFor = async (host: string) => {
    const rules = await nextConfig.redirects?.() ?? [];

    return rules.filter(rule => (rule.has ?? []).some(
        condition => condition.type === 'host' && new RegExp(`^${condition.value}$`).test(host),
    ));
};

afterEach(() => {
    launch.german = true;
    launch.legalNotice = true;
});

describe('next.config.ts legal notice guard', () => {
    it.each([true, false])('should run the placeholder guard as the legal notice switch says, offered: %s', async (live) => {
        // Arrange
        launch.legalNotice = live;
        guard.mockClear();
        vi.resetModules();

        // Act
        await import('./next.config');

        // Assert
        expect(guard).toHaveBeenCalledExactlyOnceWith({ live });
    });
});

describe('next.config.ts redirects', () => {
    it('should send the Vercel project domain permanently to the canonical origin, path kept', async () => {
        const rules = await redirectsFor('stefan-knoch-portfolio.vercel.app');

        expect(rules).toHaveLength(1);
        expect(rules[0]).toMatchObject({
            source: '/:path*',
            destination: `${siteConfig.url}/:path*`,
            permanent: true,
        });
    });

    // The host rule comes first, so a German URL on the project domain still reaches the canonical origin.
    it('should move the project domain to the canonical origin ahead of the German redirects', async () => {
        launch.german = false;
        const rules = await nextConfig.redirects?.() ?? [];

        expect(rules[0]).toMatchObject({ source: '/:path*', has: [{ type: 'host' }] });
        expect(rules.slice(1)).not.toHaveLength(0);
        rules.slice(1).forEach((rule) => {
            expect(rule.has, rule.source).toBeUndefined();
            expect(rule.source, rule.source).toMatch(/^\/de(\/|$)/);
        });
    });

    it('should redirect no German path while German is offered', async () => {
        const rules = await nextConfig.redirects?.() ?? [];

        expect(rules.map(rule => rule.source)).toEqual(['/:path*']);
    });

    it.each([
        'stefanknoch.com',
        'localhost',
        'stefan-knoch-portfolio-git-main.vercel.app',
        'stefan-knoch-portfolio-k3x9q2abc-stefan-knochs-projects.vercel.app',
        'stefan-knoch-portfolioxvercelxapp',
    ])(
        'should leave %s alone',
        async (host) => {
            expect(await redirectsFor(host)).toHaveLength(0);
        },
    );
});

describe('next.config.ts rewrites', () => {
    it('should keep serving the English share cards at their old URLs', async () => {
        const rewrites = await nextConfig.rewrites?.();

        expect(rewrites).toMatchObject({
            afterFiles: expect.arrayContaining([
                { source: '/work/:slug/opengraph-image', destination: '/work/:slug/opengraph-image-j99tbg' },
            ]),
        });
    });

    // Fallback: after every page and dynamic route, so real German pages are never shadowed.
    it('should send every German path no page claims to the German 404, after all routes', async () => {
        const rewrites = await nextConfig.rewrites?.();

        expect(rewrites).toMatchObject({
            fallback: [{ source: '/de/:path+', destination: '/de/nicht-gefunden' }],
        });
    });

    it('should leave the German 404 out while German is off, where every German path is redirected', async () => {
        launch.german = false;

        expect(await nextConfig.rewrites?.()).toMatchObject({ fallback: [] });
    });
});

describe('next.config.ts experimental flags', () => {
    // Without it app/global-not-found.tsx is ignored and an unknown URL gets Next's bare 404.
    it('should turn on the global 404', () => {
        expect(nextConfig.experimental?.globalNotFound).toBe(true);
    });
});
