/**
 * Tests for the contact page's metadata and structured data in each language.
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import { contactCopy } from '@/config/contact';
import { siteConfig } from '@/config/site';
import { intlLocale } from '@/lib/i18n/locale';
import { contactJsonLd, contactMetadata } from './contactMetadata';

const launch = vi.hoisted(() => ({ german: true }));

vi.mock('@/config/launch', () => ({
    get GERMAN_LIVE() {
        return launch.german;
    },
}));

describe('contactMetadata', () => {
    afterEach(() => {
        launch.german = true;
    });

    it('should use the dictionary\'s title as it is, with the page as canonical', () => {
        // Act
        const metadata = contactMetadata('en');

        // Assert
        expect(metadata.title).toEqual({ absolute: contactCopy.en.meta.title });
        expect(metadata.description).toBe(contactCopy.en.meta.description);
        expect(metadata.alternates).toEqual({ canonical: '/contact', languages: { 'en': '/contact', 'de': '/de/kontakt', 'x-default': '/contact' } });
        expect(metadata.openGraph).toMatchObject({ url: `${siteConfig.url}/contact` });
    });

    it('should name no twin and no alternate locale while German is off', () => {
        launch.german = false;
        const metadata = contactMetadata('en');

        expect(metadata.alternates).toEqual({ canonical: '/contact' });
        expect(metadata.openGraph).not.toHaveProperty('alternateLocale');
    });

    it('should point a German page at the German path', () => {
        expect(contactMetadata('de').alternates).toEqual({ canonical: '/de/kontakt', languages: { 'en': '/contact', 'de': '/de/kontakt', 'x-default': '/contact' } });
        expect(contactMetadata('de').openGraph).toMatchObject({ locale: 'de_DE', alternateLocale: ['en_US'] });
    });
});

describe('contactJsonLd', () => {
    it.each([
        ['en', '/contact', '/'],
        ['de', '/de/kontakt', '/de'],
    ] as const)('should name the page\'s language and its breadcrumb trail in %s', (locale, path, home) => {
        // Act
        const graph = JSON.stringify(contactJsonLd(locale));

        // Assert
        expect(graph).toContain(`"inLanguage":"${intlLocale[locale]}"`);
        expect(graph).toContain(`"@id":"${siteConfig.url}${path}#contactpage"`);
        expect(graph).toContain(`"name":"${contactCopy[locale].breadcrumbs.page}"`);
        expect(graph).toContain(`"item":"${home === '/' ? siteConfig.url : `${siteConfig.url}${home}`}"`);
    });
});
