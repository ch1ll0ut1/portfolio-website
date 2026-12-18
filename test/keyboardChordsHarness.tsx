/**
 * Mounts the page's keyboard layer (components/chrome/KeyboardChords.tsx)
 * and presses keys on it, for the tests split across
 * `components/chrome/KeyboardChords*.test.tsx`. A file still mocks
 * `next/navigation` and the launch switches itself, since `vi.mock` only
 * applies in the file that calls it.
 */

import { type Mock, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import { KeyboardChords } from '@/components/chrome/KeyboardChords';
import { setPreference } from '@/components/chrome/preferences';
import { installMatchMedia } from './motionEnv';

export interface ChordsHarness {
    /** Renders the layer, as under an open overlay when `overlayOpen`. */
    mount: (overlayOpen?: boolean) => ReturnType<typeof render>;
    onTogglePalette: Mock<() => void>;
    onOpenShortcuts: Mock<() => void>;
    scrollTo: Mock<(...args: unknown[]) => void>;
    /** Undoes `setUpChords`: real timers, the media stub, an empty body. */
    restore: () => void;
}

/** Dispatches a keydown on `target`, the body by default, and returns the event. */
export const press = (key: string, options: KeyboardEventInit & { target?: Element } = {}) => {
    const { target, ...init } = options;
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });

    // Wrapped: arming a chord sets state, which React expects inside act.
    act(() => {
        (target ?? document.body).dispatchEvent(event);
    });

    return event;
};

/**
 * Fake timers, no media query matching, fresh handlers and a stubbed
 * `window.scrollTo`, no stored theme or preferences, and single-key shortcuts
 * on. Called in `beforeEach`; `restore` goes in `afterEach`.
 */
export const setUpChords = (): ChordsHarness => {
    vi.useFakeTimers();
    const restoreMedia = installMatchMedia();
    const onTogglePalette = vi.fn<() => void>();
    const onOpenShortcuts = vi.fn<() => void>();
    const scrollTo = vi.fn<(...args: unknown[]) => void>();

    window.scrollTo = scrollTo;
    delete document.documentElement.dataset.theme;
    localStorage.clear();
    setPreference('singleKeyShortcuts', true);

    return {
        mount: (overlayOpen = false) => render(
            <KeyboardChords
                overlayOpen={overlayOpen}
                onTogglePalette={onTogglePalette}
                onOpenShortcuts={onOpenShortcuts}
            />,
        ),
        onTogglePalette,
        onOpenShortcuts,
        scrollTo,
        restore: () => {
            vi.useRealTimers();
            restoreMedia();
            document.body.innerHTML = '';
        },
    };
};
