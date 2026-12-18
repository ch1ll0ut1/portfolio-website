/**
 * Tests for the site's identity in JSON-LD: the person, the website and
 * profile page nodes in both languages, and the serializing around them. The
 * breadcrumbs and the blog's nodes are in structuredData.posts.test.ts.
 */

import { describe, it, expect } from 'vitest';
import { type BlogPost } from '@/config/blog';
import { links } from '@/config/links';
import { siteConfig, siteCopy } from '@/config/site';
import {
    PERSON_ID,
    authorRef,
    blogPostingSchema,
    jsonLdGraph,
    personSchema,
    profilePageSchema,
    serializeJsonLd,
    websiteId,
    websiteSchema,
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

describe('structuredData', () => {
    describe('serializeJsonLd', () => {
        it('should escape every opening angle bracket', () => {
            // Act
            const text = serializeJsonLd({ value: '<b></script>' });

            // Assert
            expect(text).not.toContain('<');
            expect(JSON.parse(text)).toEqual({ value: '<b></script>' });
        });
    });

    describe('jsonLdGraph', () => {
        it('should gather the nodes under one context, in order', () => {
            // Act
            const graph = jsonLdGraph({ '@type': 'A' }, { '@type': 'B' });

            // Assert
            expect(graph).toEqual({
                '@context': 'https://schema.org',
                '@graph': [{ '@type': 'A' }, { '@type': 'B' }],
            });
        });
    });

    describe('personSchema', () => {
        it('should describe the site owner with image, profiles and languages', () => {
            // Act
            const schema = personSchema();

            // Assert
            expect(schema).toMatchObject({
                '@type': 'Person',
                '@id': `${siteConfig.url}/#person`,
                'name': siteConfig.name,
                'jobTitle': [
                    { '@value': 'Freelance software architect & fractional CTO', '@language': 'en-US' },
                    { '@value': 'Freier Softwarearchitekt & Fractional CTO', '@language': 'de-DE' },
                ],
                'knowsLanguage': ['en', 'de'],
                'sameAs': expect.arrayContaining([links.social.linkedin, links.social.github]),
            });
            expect(schema.image).toEqual({
                '@type': 'ImageObject',
                'url': `${siteConfig.url}/stefan-knoch.jpg`,
                'width': 800,
                'height': 800,
            });
        });

        it('should not publish an email address', () => {
            // Act
            const schema = personSchema();

            // Assert
            expect(schema).not.toHaveProperty('email');
        });

        it('should list offers only when given some', () => {
            // Arrange
            const offer = { '@type': 'Offer', 'name': 'An offer' };

            // Act
            const without = personSchema();
            const withOffers = personSchema({ offers: [offer] });

            // Assert
            expect(without).not.toHaveProperty('makesOffer');
            expect(withOffers.makesOffer).toEqual([offer]);
        });
    });

    describe('authorRef', () => {
        it('should point at the Person node and carry enough to stand alone', () => {
            // Act
            const ref = authorRef();

            // Assert
            expect(ref).toEqual({
                '@type': 'Person',
                '@id': PERSON_ID,
                'name': siteConfig.name,
                'url': siteConfig.url,
                'jobTitle': [
                    { '@value': siteConfig.jobTitle, '@language': 'en-US' },
                    { '@value': siteCopy.de.jobTitle, '@language': 'de-DE' },
                ],
                'sameAs': [links.social.linkedin, links.social.github],
            });
        });
    });

    describe('German pages', () => {
        // One @id, one node: what it says may not depend on the page it is on.
        it('should describe the person in both languages on every page', () => {
            // Act
            const schema = personSchema();

            // Assert
            expect(schema.description).toEqual([
                { '@value': siteCopy.en.description, '@language': 'en-US' },
                { '@value': siteCopy.de.description, '@language': 'de-DE' },
            ]);
            expect(schema.jobTitle).toContainEqual({ '@value': siteCopy.de.jobTitle, '@language': 'de-DE' });
        });

        it('should make the German homepage a German profile page at its own URL', () => {
            // Act
            const schema = profilePageSchema('de');

            // Assert
            expect(schema).toMatchObject({
                '@id': `${siteConfig.url}/de#profilepage`,
                'url': `${siteConfig.url}/de`,
                'name': siteCopy.de.title,
                'inLanguage': 'de-DE',
                'mainEntity': { '@id': PERSON_ID },
            });
        });

        it('should credit a German post to the same author node as an English one', () => {
            // Act
            const german = blogPostingSchema(post, 'de');
            const english = blogPostingSchema(post, 'en');

            // Assert
            expect(german.author).toEqual(english.author);
            expect(german.publisher).toEqual(authorRef());
        });
    });

    describe('websiteSchema and profilePageSchema', () => {
        it('should describe the site as published by the person', () => {
            // Act
            const schema = websiteSchema();

            // Assert
            expect(schema).toMatchObject({
                '@type': 'WebSite',
                '@id': `${siteConfig.url}/#website`,
                'alternateName': 'stefanknoch.com',
                'url': siteConfig.url,
                'inLanguage': 'en-US',
                'publisher': { '@id': PERSON_ID },
            });
        });

        it('should give the German site its own @id, so the two languages are not merged into one node', () => {
            // Act
            const english = websiteSchema('en');
            const german = websiteSchema('de');

            // Assert
            expect(german).toMatchObject({
                '@id': `${siteConfig.url}/de#website`,
                'url': `${siteConfig.url}/de`,
                'inLanguage': 'de-DE',
            });
            expect(german['@id']).not.toBe(english['@id']);
            expect(profilePageSchema('de')).toMatchObject({ isPartOf: { '@id': german['@id'] } });
        });

        it('should make the person the main entity of the homepage', () => {
            // Act
            const schema = profilePageSchema();

            // Assert
            expect(schema).toMatchObject({
                '@type': 'ProfilePage',
                'url': siteConfig.url,
                'isPartOf': { '@id': websiteId('en') },
                'mainEntity': { '@id': PERSON_ID },
            });
        });

        it('should resolve every @id the homepage graph references', () => {
            // Arrange
            const nodes = [websiteSchema(), profilePageSchema(), personSchema()];
            const graph = jsonLdGraph(...nodes);
            const ids = new Set(nodes.map(node => node['@id']));

            // Act
            const references = JSON.stringify(graph).match(/"@id":"[^"]+"/g) ?? [];

            // Assert
            references.forEach((reference) => {
                expect(ids).toContain(JSON.parse(`{${reference}}`)['@id']);
            });
        });
    });
});
