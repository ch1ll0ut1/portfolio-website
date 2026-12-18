import type * as Launch from '@/config/launch';

interface Switches {
    german: boolean;
    legalNotice: boolean;
}

interface LaunchSwitches extends Switches {
    /** What `vi.mock('@/config/launch')` returns: its flags read the switches above at every access. */
    readonly module: typeof Launch;
    /** Sets both switches back to the values the file started with. */
    reset: () => void;
}

/**
 * Switchable launch flags for a test file, both on unless `initial` says
 * otherwise.
 *
 * `vi.mock` is hoisted above the imports, so the switches are made inside
 * `vi.hoisted` and the mock returns their `module`:
 *
 *     const launch = await vi.hoisted(async () => (await import('@/test/launchSwitches')).launchSwitches());
 *     vi.mock('@/config/launch', () => launch.module);
 *     afterEach(() => { launch.reset(); });
 *
 * The flags are getters, so code that reads them at call time follows a
 * switch flipped inside a test; code that reads them at import time needs
 * `vi.resetModules()` and a fresh import, and the mock hands that import the
 * same switches.
 */
export const launchSwitches = (initial: Partial<Switches> = {}): LaunchSwitches => {
    const start: Switches = { german: true, legalNotice: true, ...initial };
    const switches: LaunchSwitches = {
        ...start,
        module: {
            get GERMAN_LIVE() {
                return switches.german;
            },
            get LEGAL_NOTICE_LIVE() {
                return switches.legalNotice;
            },
        },
        reset: () => {
            Object.assign(switches, start);
        },
    };

    return switches;
};
