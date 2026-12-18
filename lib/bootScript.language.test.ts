/**
 * Tests for the boot script's first block, the language redirect, with
 * German offered: a stored choice, the browser's language, a page restored
 * from the back/forward cache and unusable storage. The classes it leaves on
 * <html>, and the script with German off, are in bootScript.test.ts.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { html, ORIGIN, pageshow, setUpBootScript, tearDownBootScript, visit } from '../test/bootScriptHarness';
import { LANGUAGE_STORAGE_KEY } from './i18n/locale';
import { twinPath } from './i18n/paths';

/** A representative page of every route type, in both languages. */
const ROUTES = [
    '/',
    '/blog',
    '/blog/x',
    '/work/x',
    '/services',
    '/contact',
    '/privacy',
    '/imprint',
    '/de',
    '/de/blog',
    '/de/blog/x',
    '/de/referenzen/x',
    '/de/leistungen',
    '/de/kontakt',
    '/de/datenschutz',
    '/de/impressum',
];

describe('buildBootScript language', () => {
    beforeEach(setUpBootScript);
    afterEach(tearDownBootScript);

    describe('a stored choice', () => {
        it.each([
            ['en', '/services', null],
            ['en', '/de/leistungen', '/services'],
            ['de', '/services', '/de/leistungen'],
            ['de', '/de/leistungen', null],
            ['de', '/', '/de'],
            ['en', '/de', '/'],
            ['en', '/de/', '/'],
        ] as const)('stored %s on %s should go to %s', (stored, path, target) => {
            expect(visit({ path, stored })).toBe(target);
        });

        it('should apply whatever the browser says and wherever the visitor came from', () => {
            expect(visit({ path: '/de/kontakt', stored: 'en', languages: ['de-DE'], referrer: 'https://google.com/' })).toBe('/contact');
        });

        it('should apply on arrival from within the site', () => {
            expect(visit({ path: '/blog/x', stored: 'de', referrer: `${ORIGIN}/blog` })).toBe('/de/blog/x');
        });

        it('should ignore a value that is no language', () => {
            localStorage.setItem(LANGUAGE_STORAGE_KEY, 'fr');

            expect(visit({ path: '/de' })).toBeNull();
        });
    });

    describe('no stored choice', () => {
        it.each([
            [['de-DE'], '/de/leistungen'],
            [['de-AT'], '/de/leistungen'],
            [['DE'], '/de/leistungen'],
            [['fr', 'de'], '/de/leistungen'],
            [['en-US'], null],
            [['en', 'de'], null],
            [['fr'], null],
        ])('browser %j on an English page should go to %s', (languages, target) => {
            expect(visit({ path: '/services', languages })).toBe(target);
        });

        it('should fall back to navigator.language when the list is empty', () => {
            expect(visit({ path: '/', languages: [], language: 'de-CH' })).toBe('/de');
        });

        it('should never move a German page, whatever the browser says', () => {
            expect(visit({ path: '/de/leistungen', languages: ['en-US'] })).toBeNull();
        });

        it('should leave a crawler (en-US, nothing stored) where it is', () => {
            expect(visit({ path: '/blog/x', languages: ['en-US'], language: 'en-US' })).toBeNull();
        });

        it('should not redirect on arrival from within the site', () => {
            expect(visit({ path: '/services', languages: ['de-DE'], referrer: `${ORIGIN}/de/leistungen` })).toBeNull();
            expect(visit({ path: '/services', languages: ['de-DE'], referrer: ORIGIN })).toBeNull();
        });

        it('should redirect on arrival from another site', () => {
            expect(visit({ path: '/services', languages: ['de-DE'], referrer: 'https://www.google.com/' })).toBe('/de/leistungen');
        });

        it('should treat a host that only starts like this one as another site', () => {
            expect(visit({ path: '/services', languages: ['de-DE'], referrer: `${ORIGIN}.evil.example/` })).toBe('/de/leistungen');
        });
    });

    it('should carry the query and hash across', () => {
        expect(visit({ path: '/blog/x', search: '?utm_source=x', hash: '#intro', stored: 'de' })).toBe('/de/blog/x?utm_source=x#intro');
        expect(visit({ path: '/de/kontakt', search: '?topic=audit', hash: '#form', stored: 'en' })).toBe('/contact?topic=audit#form');
    });

    it('should collapse the slashes after /de, never leaving the site for a protocol-relative URL', () => {
        expect(visit({ path: '/de//evil.com', stored: 'en' })).toBe('/evil.com');
        expect(visit({ path: '/de///evil.com/x', stored: 'en' })).toBe('/evil.com/x');
    });

    describe('a page restored from the back/forward cache', () => {
        // The visitor switched to German on /blog/x; Back restores the English /blog untouched.
        it('should apply the choice stored since it was first loaded', () => {
            expect(visit({ path: '/blog' })).toBeNull();
            localStorage.setItem(LANGUAGE_STORAGE_KEY, 'de');
            const replace = vi.fn<(url: string) => void>();

            vi.stubGlobal('location', { origin: ORIGIN, pathname: '/blog', search: '', hash: '', replace });
            pageshow(true);

            expect(replace).toHaveBeenCalledExactlyOnceWith('/de/blog');
            expect(html.style.visibility).toBe('hidden');
        });

        it('should leave a page already in the stored language, so the twin cannot bounce back', () => {
            expect(visit({ path: '/de/blog', stored: 'de' })).toBeNull();
            const replace = vi.fn<(url: string) => void>();

            vi.stubGlobal('location', { origin: ORIGIN, pathname: '/de/blog', search: '', hash: '', replace });
            pageshow(true);

            expect(replace).not.toHaveBeenCalled();
        });

        it('should not run the browser-language detection again', () => {
            expect(visit({ path: '/blog', languages: ['de-DE'], referrer: `${ORIGIN}/` })).toBeNull();
            Object.defineProperty(document, 'referrer', { value: 'https://www.google.com/', configurable: true });
            const replace = vi.fn<(url: string) => void>();

            vi.stubGlobal('location', { origin: ORIGIN, pathname: '/blog', search: '', hash: '', replace });
            pageshow(true);

            expect(replace).not.toHaveBeenCalled();
        });

        it('should do nothing on an ordinary load', () => {
            expect(visit({ path: '/blog' })).toBeNull();
            localStorage.setItem(LANGUAGE_STORAGE_KEY, 'de');
            const replace = vi.fn<(url: string) => void>();

            vi.stubGlobal('location', { origin: ORIGIN, pathname: '/blog', search: '', hash: '', replace });
            pageshow(false);

            expect(replace).not.toHaveBeenCalled();
        });
    });

    it('should hide the page only when it is being replaced', () => {
        visit({ path: '/services' });

        expect(html.style.visibility).toBe('');

        visit({ path: '/services', stored: 'de' });

        expect(html.style.visibility).toBe('hidden');
    });

    it('should still set the other classes after a redirect', () => {
        visit({ path: '/services', stored: 'de' });

        expect(html).toHaveClass('js', 'motion');
    });

    describe('unusable storage', () => {
        beforeEach(() => {
            vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
                throw new Error('SecurityError');
            });
        });

        it('should detect as if nothing were stored', () => {
            expect(visit({ path: '/services', languages: ['de-DE'] })).toBe('/de/leistungen');
            expect(visit({ path: '/services', languages: ['en-US'] })).toBeNull();
            expect(visit({ path: '/de/leistungen', languages: ['en-US'] })).toBeNull();
        });
    });

    describe.each(ROUTES)('on %s', (path) => {
        it.each(['en', 'de'] as const)('should go where twinPath sends a stored %s', (stored) => {
            const expected = twinPath(path, stored);

            expect(visit({ path, stored })).toBe(expected === path ? null : expected);
        });
    });
});
