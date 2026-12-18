/**
 * The launch switches: which parts of the site are live. The values are in
 * `launch.json`, which the check scripts in `scripts/` import too, so one file
 * decides for the site and for its checks.
 */

import launch from './launch.json';

/** Whether the German pages are offered; what it turns off is in CLAUDE.md "Launch switches". */
export const GERMAN_LIVE: boolean = launch.german;

/** Whether the legal notice is offered; what it turns off is in CLAUDE.md "Launch switches". */
export const LEGAL_NOTICE_LIVE: boolean = launch.legalNotice;
