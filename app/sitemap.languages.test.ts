/**
 * Tests for the sitemap's language entries in both states of the launch
 * switch: German twins and their alternates while German is offered, English
 * pages alone while it is off.
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import { blogPosts } from '@/config/blog';
import { caseStudies } from '@/config/caseStudies';
import { siteConfig } from '@/config/site';
import sitemap from './sitemap';

const launch = vi.hoisted(() => ({ german: true }));

vi.mock('@/config/launch', () => ({
    get GERMAN_LIVE() {
        return launch.german;
    },
    // On, so the legal notice's twin is listed like every other page's.
    LEGAL_NOTICE_LIVE: true,
}));

describe('sitemap languages', () => {
    const pathOf = (url: string) => new URL(url).pathname;

    it('should list the English and German services pages as each other’s translations, English as the default', () => {
        // Act
        const entries = sitemap().filter(entry => ['/services', '/de/leistungen'].includes(pathOf(entry.url)));
        const languages = {
            'en': `${siteConfig.url}/services`,
            'de': `${siteConfig.url}/de/leistungen`,
            'x-default': `${siteConfig.url}/services`,
        };

        // Assert
        expect(entries).toHaveLength(2);
        entries.forEach((entry) => {
            expect(entry.alternates).toEqual({ languages });
        });
    });

    it('should list the German twin of every page', () => {
        // Act
        const paths = sitemap().map(entry => pathOf(entry.url));

        // Assert
        ['/de', '/de/blog', '/de/kontakt', '/de/datenschutz', '/de/impressum', '/de/leistungen'].forEach((path) => {
            expect(paths).toContain(path);
        });
        blogPosts.forEach((post) => {
            expect(paths).toContain(`/de/blog/${post.slug}`);
        });
        caseStudies.forEach((study) => {
            expect(paths).toContain(`/de/referenzen/${study.slug}`);
        });
    });

    it('should name each entry among its own translations, and be named back by every one of them', () => {
        // Arrange
        const entries = sitemap();
        const byUrl = new Map(entries.map(entry => [entry.url, entry]));

        // Assert
        entries.filter(entry => entry.alternates).forEach((entry) => {
            const languages = entry.alternates?.languages ?? {};

            expect(Object.keys(languages).sort(), entry.url).toEqual(['de', 'en', 'x-default']);
            expect(languages['x-default'], entry.url).toBe(languages.en);
            expect(Object.values(languages), entry.url).toContain(entry.url);
            [languages.en, languages.de].forEach((twin) => {
                expect(byUrl.get(twin ?? '')?.alternates, `${entry.url} → ${twin}`).toEqual(entry.alternates);
            });
        });
    });

    it('should date a German page like its English twin', () => {
        // Act
        const entries = sitemap();

        // Assert
        entries.filter(entry => pathOf(entry.url).startsWith('/de/')).forEach((entry) => {
            const english = entries.find(item => item.url === entry.alternates?.languages?.en);

            expect(english?.lastModified, entry.url).toEqual(entry.lastModified);
        });
    });

    it('should list the homepage and the German homepage as each other’s translations', () => {
        // Act
        const entries = sitemap().filter(entry => ['/', '/de'].includes(pathOf(entry.url)));
        const languages = {
            'en': siteConfig.url,
            'de': `${siteConfig.url}/de`,
            'x-default': siteConfig.url,
        };

        // Assert
        expect(entries.map(entry => entry.url)).toEqual([siteConfig.url, `${siteConfig.url}/de`]);
        entries.forEach((entry) => {
            expect(entry.alternates).toEqual({ languages });
        });
    });
});

describe('sitemap while German is off', () => {
    const isGerman = (url: string) => /^\/de(\/|$)/.test(new URL(url).pathname);

    afterEach(() => {
        launch.german = true;
    });

    it('should list only the English pages, dated as before and naming no translation', () => {
        // Arrange
        const english = sitemap().filter(entry => !isGerman(entry.url));

        // Act
        launch.german = false;
        const entries = sitemap();

        // Assert
        expect(entries).toEqual(english.map(({ url, lastModified }) => ({ url, lastModified })));
        entries.forEach((entry) => {
            expect(isGerman(entry.url), entry.url).toBe(false);
            expect(entry, entry.url).not.toHaveProperty('alternates');
        });
    });
});
