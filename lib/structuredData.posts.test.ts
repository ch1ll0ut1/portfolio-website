/**
 * Tests for the JSON-LD of the blog: breadcrumbs, each post's BlogPosting and
 * the blog index. The site's identity nodes are in structuredData.test.ts.
 */

import { describe, it, expect } from 'vitest';
import { type BlogPost } from '@/config/blog';
import { siteConfig } from '@/config/site';
import {
    PERSON_ID,
    blogPostBreadcrumbs,
    blogPostingSchema,
    blogSchema,
    breadcrumbSchema,
} from './structuredData';

const post: BlogPost = {
    id: 'x',
    title: 'A post',
    excerpt: 'What it says.',
    date: '2026-01-02',
    tags: ['One', 'Two'],
    slug: 'a-post',
    published: true,
};

describe('structuredData posts', () => {
    describe('breadcrumbSchema', () => {
        it('should number the steps from one and resolve their paths', () => {
            // Act
            const schema = breadcrumbSchema([
                { name: 'Home', path: '/' },
                { name: 'Writing', path: '/blog' },
            ]);

            // Assert
            expect(schema).toEqual({
                '@type': 'BreadcrumbList',
                'itemListElement': [
                    { '@type': 'ListItem', 'position': 1, 'name': 'Home', 'item': siteConfig.url },
                    { '@type': 'ListItem', 'position': 2, 'name': 'Writing', 'item': `${siteConfig.url}/blog` },
                ],
            });
        });

        it('should trail a post from home through the blog', () => {
            // Act
            const items = blogPostBreadcrumbs(post, 'en');

            // Assert
            expect(items).toEqual([
                { name: 'Home', path: '/' },
                { name: 'Writing', path: '/blog' },
                { name: 'A post', path: '/blog/a-post' },
            ]);
        });
    });

    describe('blogPostingSchema', () => {
        it('should name the person as publisher instead of an organization logo', () => {
            // Act
            const schema = blogPostingSchema(post, 'en');

            // Assert
            expect(schema.publisher).toMatchObject({ '@type': 'Person', '@id': PERSON_ID, 'name': siteConfig.name });
            expect(schema.author).toMatchObject({ '@id': PERSON_ID });
            expect(JSON.stringify(schema)).not.toContain('logo');
        });

        it('should point its image and URL at the post', () => {
            // Act
            const schema = blogPostingSchema(post, 'en');

            // Assert
            expect(schema.url).toBe(`${siteConfig.url}/blog/a-post`);
            expect(schema.image).toBe(`${siteConfig.url}/blog/a-post/card.png`);
            expect(schema.inLanguage).toBe('en-US');
        });

        it('should point a German post at its German page and card, in German', () => {
            // Act
            const schema = blogPostingSchema(post, 'de');
            const items = blogPostBreadcrumbs(post, 'de');

            // Assert
            expect(schema.url).toBe(`${siteConfig.url}/de/blog/a-post`);
            expect(schema.image).toBe(`${siteConfig.url}/de/blog/a-post/card.png`);
            expect(schema.inLanguage).toBe('de-DE');
            expect(items.map(item => item.path)).toEqual(['/de', '/de/blog', '/de/blog/a-post']);
        });

        it('should link the English original and its German translation both ways', () => {
            // Act
            const english = blogPostingSchema(post, 'en', true);
            const german = blogPostingSchema(post, 'de', true);

            // Assert
            expect(english.workTranslation).toEqual({ '@type': 'BlogPosting', 'url': `${siteConfig.url}/de/blog/a-post`, 'inLanguage': 'de-DE' });
            expect(german.translationOfWork).toEqual({ '@type': 'BlogPosting', 'url': `${siteConfig.url}/blog/a-post`, 'inLanguage': 'en-US' });
            expect(english).not.toHaveProperty('translationOfWork');
            expect(german).not.toHaveProperty('workTranslation');
        });

        it.each(['en', 'de'] as const)('should link the %s post to no translation while German is off', (locale) => {
            // Act
            const schema = blogPostingSchema(post, locale, false);

            // Assert
            expect(schema).not.toHaveProperty('workTranslation');
            expect(schema).not.toHaveProperty('translationOfWork');
        });

        it('should date the post in Bangkok time', () => {
            // Act
            const schema = blogPostingSchema(post, 'en');

            // Assert
            expect(schema.datePublished).toBe('2026-01-02T00:00:00+07:00');
            expect(schema.dateModified).toBe('2026-01-02T00:00:00+07:00');
        });

        it('should date the modification by the post\'s update when it has one', () => {
            // Act
            const schema = blogPostingSchema({ ...post, updated: '2026-03-04' }, 'en');

            // Assert
            expect(schema.datePublished).toBe('2026-01-02T00:00:00+07:00');
            expect(schema.dateModified).toBe('2026-03-04T00:00:00+07:00');
        });
    });

    describe('blogSchema', () => {
        it('should list one posting per post', () => {
            // Act
            const schema = blogSchema([post, { ...post, id: 'y', slug: 'b-post' }], 'en');

            // Assert
            expect(schema.blogPost).toHaveLength(2);
        });
    });
});
