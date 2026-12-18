/**
 * Runs the pre-paint boot script (lib/bootScript.ts) as the browser runs it,
 * from its string, for the tests split across `lib/bootScript*.test.ts`.
 * `location`, `navigator` and the referrer are stand-ins, since jsdom will
 * not navigate.
 *
 * A file calls `setUpBootScript()` in `beforeEach` and `tearDownBootScript()`
 * in `afterEach`; German is on unless a test calls `switchGerman(false)`.
 */

import { vi } from 'vitest';
import { buildBootScript } from '@/lib/bootScript';
import { CONSENT_KEY } from '@/lib/consentStorage';
import { LANGUAGE_STORAGE_KEY, type Locale } from '@/lib/i18n/locale';
import { installMatchMedia } from './motionEnv';

export const html = document.documentElement;
export const ORIGIN = 'https://stefan-knoch.dev';

const SCRIPTS = { on: buildBootScript({ german: true }), off: buildBootScript({ german: false }) };
let script = SCRIPTS.on;
let restoreMedia: () => void = () => undefined;

/** Each run adds its own pageshow listener to the one window: collected to take them off again. */
export const pageshowListeners: EventListenerOrEventListenerObject[] = [];

/** Picks the script the next run uses: built with German on or off. */
export const switchGerman = (german: boolean) => {
    script = german ? SCRIPTS.on : SCRIPTS.off;
};

/** Replaces the media queries that match, e.g. `(prefers-reduced-motion: reduce)`. */
export const setMatchingMedia = (queries: string[]) => {
    restoreMedia();
    restoreMedia = installMatchMedia(queries);
};

export const runBootScript = () => {
    // Through Reflect.apply, which takes the untyped `Function` the constructor returns.
    // eslint-disable-next-line @typescript-eslint/no-implied-eval -- running the inline script is the point.
    Reflect.apply(new Function(script), undefined, []);
};

export const storeConsent = (record: unknown) => {
    localStorage.setItem(CONSENT_KEY, JSON.stringify(record));
};

export interface Visit {
    path: string;
    search?: string;
    hash?: string;
    /** `navigator.languages`; empty falls back to `navigator.language`. */
    languages?: string[];
    language?: string;
    referrer?: string;
    stored?: Locale;
}

/** Runs the script for one arrival and returns where it sent the page, or null when it stayed. */
export const visit = ({ path, search = '', hash = '', languages = ['en-US'], language = 'en-US', referrer = '', stored }: Visit) => {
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

/** A return to the page; `persisted` when the browser restored it from its back/forward cache. */
export const pageshow = (persisted: boolean) => {
    const event = new Event('pageshow');

    Object.defineProperty(event, 'persisted', { value: persisted });
    window.dispatchEvent(event);
};

export const setUpBootScript = () => {
    restoreMedia = installMatchMedia([]);
    const add = window.addEventListener.bind(window);

    vi.spyOn(window, 'addEventListener').mockImplementation((type: string, listener: EventListenerOrEventListenerObject) => {
        if (type === 'pageshow') {
            pageshowListeners.push(listener);
        }
        add(type, listener);
    });
};

export const tearDownBootScript = () => {
    script = SCRIPTS.on;
    pageshowListeners.splice(0).forEach((listener) => {
        window.removeEventListener('pageshow', listener);
    });
    html.className = '';
    html.style.visibility = '';
    delete html.dataset.theme;
    localStorage.clear();
    restoreMedia();
    restoreMedia = () => undefined;
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    Reflect.deleteProperty(document, 'referrer');
};
