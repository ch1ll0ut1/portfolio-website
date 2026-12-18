/**
 * Tests for the pre-paint boot script: the classes it leaves on <html> for
 * the stored theme, the motion switch, the armed entrance and a stored
 * consent choice, and with German off, where it must move no one. The
 * language redirect it runs first with German offered is in
 * bootScript.language.test.ts.
 */

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
    html,
    pageshow,
    pageshowListeners,
    runBootScript,
    setMatchingMedia,
    setUpBootScript,
    storeConsent,
    switchGerman,
    tearDownBootScript,
    visit,
    type Visit,
} from '../test/bootScriptHarness';
import { CONSENT_KEY, CONSENT_VERSION } from './consentStorage';

describe('buildBootScript', () => {
    beforeEach(setUpBootScript);
    afterEach(tearDownBootScript);

    it.each(['on', 'off'] as const)('should apply the stored theme and arm the entrance when motion is allowed, German %s', (german) => {
        switchGerman(german === 'on');
        localStorage.setItem('sk-theme', 'light');
        runBootScript();

        expect(html.dataset.theme).toBe('light');
        expect(html).toHaveClass('js', 'motion', 'is-pre');
    });

    it('should leave the entrance unarmed under reduced motion', () => {
        setMatchingMedia(['(prefers-reduced-motion: reduce)']);
        runBootScript();

        expect(html).toHaveClass('js');
        expect(html).not.toHaveClass('motion');
        expect(html).not.toHaveClass('is-pre');
    });

    describe('with German off', () => {
        beforeEach(() => {
            switchGerman(false);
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
