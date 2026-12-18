/**
 * The launch switches for the check scripts, from the same `config/launch.json`
 * the site reads. Plain JavaScript has no types to catch a renamed or missing
 * key, which would read as `false` and quietly skip German or the legal
 * notice, so each key is checked here and a bad file stops the script.
 */

import launch from '../config/launch.json' with { type: 'json' };

const readSwitch = (key) => {
    const value = launch[key];

    if (typeof value !== 'boolean') {
        throw new Error(`config/launch.json: "${key}" must be true or false, found ${JSON.stringify(value)}`);
    }

    return value;
};

export const GERMAN_LIVE = readSwitch('german');
export const LEGAL_NOTICE_LIVE = readSwitch('legalNotice');
