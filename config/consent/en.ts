import type { ConsentCopy } from './types';

export const consentEn: ConsentCopy = {
    title: 'Cookie preferences',
    privacyLink: 'Privacy policy',
    banner: {
        body: 'With your consent, analytics cookies show me how the site is used. You can change or withdraw it any time in the footer.',
        customize: 'Customize',
        rejectAll: 'Reject all',
        acceptAll: 'Accept all',
    },
    dialog: {
        close: 'Close cookie preferences',
        intro: 'Switch each kind of cookie on or off. Essential storage stays on, because the site needs it to work.',
        cancel: 'Cancel',
        save: 'Save preferences',
    },
    alwaysOn: 'always on',
    categories: {
        essential: {
            title: 'Essential storage',
            description: 'Your browser keeps your consent choice and site settings (theme) on this device. Needed for the site to work; cannot be switched off.',
        },
        analytics: {
            title: 'Analytics cookies',
            description: 'Report via Google Analytics how visitors move through the site, so I can see what is worth keeping. Google Analytics is not loaded at all unless this is on.',
        },
    },
};
