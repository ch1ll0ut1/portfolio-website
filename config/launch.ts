/**
 * The launch switches: which parts of the site are live. The values are in
 * `launch.json`, which the check scripts in `scripts/` import too, so one file
 * decides for the site and for its checks.
 */

import launch from './launch.json';

/**
 * Whether the German pages are offered. Off, the site is English only: every
 * `/de` URL redirects to its English twin (next.config.ts), and nothing on
 * the site points at German — no language switch, no hreflang, no German
 * sitemap entries — and the boot script detects no language. The German
 * pages are still built.
 */
export const GERMAN_LIVE: boolean = launch.german;

/**
 * Whether the legal notice is offered. Off, `/imprint` and `/de/impressum`
 * answer 404, the footer and the privacy policy do not link to it, the
 * sitemap does not list it, and a production build does not stop on its
 * placeholders (`assertLegalNoticeFilled`). Its words, facts and share images
 * stay in place for when it is turned on.
 */
export const LEGAL_NOTICE_LIVE: boolean = launch.legalNotice;
