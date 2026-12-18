/**
 * Tests for the German routing rules in both states of the launch switch. The
 * redirects are run through Next's own matcher, so each case checks where
 * Next actually sends the URL, not only how the rules are written.
 */

import { describe, expect, it } from 'vitest';
// Next's internals on purpose: they prove the redirects against Next's own
// matcher. A Next upgrade may move these paths.
import { getPathMatch } from 'next/dist/shared/lib/router/utils/path-match';
import { prepareDestination } from 'next/dist/shared/lib/router/utils/prepare-destination';
import { germanFallbackRewrites, germanRedirects } from './languageRoutes';
import { DE_SEGMENTS, twinPath } from './paths';

/** Where the first matching redirect sends `path`, or null when none matches. */
const redirectOf = (path: string) => {
    for (const rule of germanRedirects(false)) {
        const params = getPathMatch(rule.source, { removeUnnamedParams: true, strict: true })(path);

        if (params) {
            return prepareDestination({ appendParamsToQuery: false, destination: rule.destination, params, query: {} }).newUrl;
        }
    }

    return null;
};

describe('germanRedirects', () => {
    it('should redirect nothing while German is offered', () => {
        expect(germanRedirects(true)).toEqual([]);
    });

    describe('while German is off', () => {
        it('should redirect temporarily, since German comes back', () => {
            germanRedirects(false).forEach((rule) => {
                expect(rule.permanent, rule.source).toBe(false);
            });
        });

        it.each([
            ['/de', '/'],
            ['/de/leistungen', '/services'],
            ['/de/kontakt', '/contact'],
            ['/de/datenschutz', '/privacy'],
            ['/de/impressum', '/imprint'],
            ['/de/referenzen/some-study', '/work/some-study'],
            ['/de/blog', '/blog'],
            ['/de/blog/a-post', '/blog/a-post'],
            ['/de/feed.xml', '/feed.xml'],
            ['/de/leistungen/opengraph-image', '/services/opengraph-image'],
        ])('should send %s to its English twin %s', (path, target) => {
            expect(redirectOf(path)).toBe(target);
        });

        it.each(Object.values(DE_SEGMENTS))('should send /de/%s where twinPath does', (segment) => {
            const path = `/de/${segment}/x`;

            expect(redirectOf(path)).toBe(twinPath(path, 'en'));
        });

        it.each(['/', '/services', '/deutsch', '/blog/de'])('should leave %s alone', (path) => {
            expect(redirectOf(path)).toBeNull();
        });
    });
});

describe('germanFallbackRewrites', () => {
    // Fallback: after every page and dynamic route, so real German pages are never shadowed.
    it('should send every German path no page claims to the German 404 while German is offered', () => {
        expect(germanFallbackRewrites(true)).toEqual([{ source: '/de/:path+', destination: '/de/nicht-gefunden' }]);
    });

    it('should rewrite nothing while German is off, since every German path is redirected first', () => {
        expect(germanFallbackRewrites(false)).toEqual([]);
    });
});
