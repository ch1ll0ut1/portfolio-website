import { MetadataRoute } from 'next';
import { blogPosts, lastModified } from '@/config/blog';
import { caseStudiesFor, caseStudyPath } from '@/config/caseStudies';
import { GERMAN_LIVE, LEGAL_NOTICE_LIVE } from '@/config/launch';
import { absoluteUrl, siteConfig } from '@/config/site';
import { localizedPath, pageAlternates } from '@/lib/i18n/paths';
import { SERVICES_PATH } from '@/lib/serviceStructuredData';

/** One page of the site, by its English path; its German twin is derived from it. */
interface Page {
    enPath: string;
    lastModified: Date;
}

/**
 * Every indexable page with a real last-modified date: posts carry their own,
 * and the static pages share one fixed date so a deploy alone does not mark
 * them changed. The blog index changes when any of its posts does. The case
 * study pages count as static pages.
 *
 * Each page is listed in both languages, each entry naming both as its
 * translations with English as `x-default`, the same map the pages' own
 * hreflang links carry (`pageAlternates`). A German page is dated like its
 * English one: the facts behind both are the same. While German is off
 * (`GERMAN_LIVE`), only the English page is listed, without alternates. The
 * legal notice is listed only while it is offered (`LEGAL_NOTICE_LIVE`).
 *
 * Only published posts are listed, whatever the environment: the dev server
 * shows drafts, but the sitemap is what tooling reads as "the posts this site
 * serves" (the visual and accessibility checks sample it).
 *
 * No `changeFrequency` or `priority`: Google ignores both, and only an honest
 * `lastModified` moves anything.
 */
export default function sitemap(): MetadataRoute.Sitemap {
    return pages(LEGAL_NOTICE_LIVE).flatMap(page => pairEntries(page, GERMAN_LIVE));
}

/** The route table: every page the sitemap lists, by its English path; the legal notice only while `legalNotice` is on. */
function pages(legalNotice: boolean): Page[] {
    const posts = blogPosts.filter(post => post.published);
    const staticUpdated = new Date(siteConfig.staticPagesUpdated);
    const newestChange = posts.map(lastModified).sort().at(-1);
    const blogUpdated = newestChange ? new Date(newestChange) : staticUpdated;

    return [
        { enPath: '/', lastModified: staticUpdated },
        { enPath: '/blog', lastModified: blogUpdated },
        { enPath: SERVICES_PATH, lastModified: staticUpdated },
        { enPath: '/contact', lastModified: staticUpdated },
        { enPath: '/privacy', lastModified: staticUpdated },
        ...legalNotice ? [{ enPath: '/imprint', lastModified: staticUpdated }] : [],
        ...posts.map(post => ({ enPath: `/blog/${post.slug}`, lastModified: new Date(lastModified(post)) })),
        ...caseStudiesFor('en').map(study => ({ enPath: caseStudyPath(study), lastModified: staticUpdated })),
    ];
}

/** The English page and its German twin, each listing both as its translations; only the English page while `german` is off. */
function pairEntries(page: Page, german: boolean): MetadataRoute.Sitemap {
    if (!german) {
        return [{ url: absoluteUrl(page.enPath), lastModified: page.lastModified }];
    }

    const languages = Object.fromEntries(Object.entries(pageAlternates(page.enPath)).map(([language, path]) => [language, absoluteUrl(path)]));

    return [page.enPath, localizedPath('de', page.enPath)].map(path => ({
        url: absoluteUrl(path),
        lastModified: page.lastModified,
        alternates: { languages },
    }));
}
