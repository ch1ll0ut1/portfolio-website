/**
 * Tests for the pre-paint boot script: the language redirect it runs first,
 * then the classes it leaves on <html> for the stored theme, the motion
 * switch, the armed entrance and a stored consent choice. The script is run
 * as the browser runs it, from its string: with German offered, and with
 * German off, where it must move no one.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installMatchMedia } from '../test/motionEnv';
import { buildBootScript } from './bootScript';
import { CONSENT_KEY, CONSENT_VERSION } from './consentStorage';
import { LANGUAGE_STORAGE_KEY, type Locale } from './i18n/locale';
import { twinPath } from './i18n/paths';

const html = document.documentElement;
const ORIGIN = 'https://stefan-knoch.dev';

const SCRIPTS = { on: buildBootScript({ german: true }), off: buildBootScript({ german: false }) };
/** The script the next run uses; German is on unless a test says otherwise. */
let script = SCRIPTS.on;

const runBootScript = () => {
    // eslint-disable-next-line @typescript-eslint/no-implied-eval -- running the inline script is the point.
    new Function(script)();
};

const storeConsent = (record: unknown) => {
    localStorage.setItem(CONSENT_KEY, JSON.stringify(record));
};

interface Visit {
    path: string;
    search?: string;
    hash?: string;
    /** `navigator.languages`; empty falls back to `navigator.language`. */
    languages?: string[];
    language?: string;
    referrer?: string;
    stored?: Locale;
}

/**
 * Runs the script for one arrival and returns where it sent the page, or null
 * when it stayed. `location`, `navigator` and the referrer are stand-ins, since
 * jsdom will not navigate.
 */
const visit = ({ path, search = '', hash = '', languages = ['en-US'], language = 'en-US', referrer = '', stored }: Visit) => {
    const replace = vi.fn<(url: string) => void>();

    vi.stubGlobal('location', { origin: ORIGIN, pathname: path, search, hash, replace });
    vi.stubGlobal('navigator', { languages, language });
    Object.defineProperty(document, 'referrer', { value: referrer, configurable: true });

    if (stored) {
        localStorage.setItem(LANGUAGE_STORAGE_KEY, stored);
    }

    runBootScript();

    return replace.mock.calls[0]?.[0] ?? null;
};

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

/** A return to the page; `persisted` when the browser restored it from its back/forward cache. */
const pageshow = (persisted: boolean) => {
    const event = new Event('pageshow');

    Object.defineProperty(event, 'persisted', { value: persisted });
    window.dispatchEvent(event);
};

describe('buildBootScript', () => {
    let restoreMedia: () => void;
    const pageshowListeners: EventListenerOrEventListenerObject[] = [];

    beforeEach(() => {
        restoreMedia = installMatchMedia([]);
        // Each run adds its own pageshow listener to the one window: collect them to take them off again.
        const add = window.addEventListener.bind(window);

        vi.spyOn(window, 'addEventListener').mockImplementation((type: string, listener: EventListenerOrEventListenerObject) => {
            if (type === 'pageshow') {
                pageshowListeners.push(listener);
            }
            add(type, listener);
        });
    });

    afterEach(() => {
        script = SCRIPTS.on;
        pageshowListeners.splice(0).forEach((listener) => {
            window.removeEventListener('pageshow', listener);
        });
        html.className = '';
        html.style.visibility = '';
        delete html.dataset.theme;
        localStorage.clear();
        restoreMedia();
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
        Reflect.deleteProperty(document, 'referrer');
    });

    it.each(['on', 'off'] as const)('should apply the stored theme and arm the entrance when motion is allowed, German %s', (german) => {
        script = SCRIPTS[german];
        localStorage.setItem('sk-theme', 'light');
        runBootScript();

        expect(html.dataset.theme).toBe('light');
        expect(html).toHaveClass('js', 'motion', 'is-pre');
    });

    it('should leave the entrance unarmed under reduced motion', () => {
        restoreMedia();
        restoreMedia = installMatchMedia(['(prefers-reduced-motion: reduce)']);
        runBootScript();

        expect(html).toHaveClass('js');
        expect(html).not.toHaveClass('motion');
        expect(html).not.toHaveClass('is-pre');
    });

    describe('language', () => {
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

    describe('with German off', () => {
        beforeEach(() => {
            script = SCRIPTS.off;
        });

        it.each<[string, Visit]>([
            ['a stored de on an English page', { path: '/services', stored: 'de' }],
            ['a stored en on a German page', { path: '/de/leistungen', stored: 'en' }],
            ['a German browser arriving from another site', { path: '/services', languages: ['de-DE'], referrer: 'https://www.google.com/' }],
        ])('should leave %s where it is', (_case, arrival) => {
            expect(visit(arrival)).toBeNull();
            expect(html.style.visibility).toBe('');
        });

        it('should not act on a page restored from the back/forward cache', () => {
            visit({ path: '/blog', stored: 'de' });
            pageshow(true);

            expect(pageshowListeners).toHaveLength(0);
        });

        it('should still set the other classes', () => {
            storeConsent({ version: CONSENT_VERSION, consent: { analytics: true, essential: true } });
            visit({ path: '/services', stored: 'de' });

            expect(html).toHaveClass('js', 'motion', 'has-consent');
        });
    });

    describe('stored consent', () => {
        it('should mark a current choice, granted or denied, so the banner never paints', () => {
            storeConsent({ version: CONSENT_VERSION, consent: { analytics: false, essential: true } });
            runBootScript();

            expect(html).toHaveClass('has-consent');
        });

        it('should not mark a first visit', () => {
            runBootScript();

            expect(html).not.toHaveClass('has-consent');
        });

        it.each([
            ['an older consent version', { version: '1.0', consent: { analytics: true, essential: true } }],
            ['a record without an analytics flag', { version: CONSENT_VERSION, consent: { essential: true } }],
            ['a record without a consent object', { version: CONSENT_VERSION }],
            ['a value that is not a record', 'yes'],
        ])('should not mark %s, which the banner still asks about', (_, record) => {
            storeConsent(record);
            runBootScript();

            expect(html).not.toHaveClass('has-consent');
        });

        it('should survive a corrupt record and still set the other classes', () => {
            localStorage.setItem(CONSENT_KEY, '{not json');
            runBootScript();

            expect(html).not.toHaveClass('has-consent');
            expect(html).toHaveClass('js', 'motion');
        });
    });
});
