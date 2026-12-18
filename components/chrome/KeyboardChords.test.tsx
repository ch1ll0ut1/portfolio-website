/**
 * Tests for the page's keyboard layer: what each shortcut and chord does.
 * What keeps them from firing (typing, a modifier, an open overlay, a repeat,
 * the single-key switch) is in KeyboardChords.guards.test.tsx.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from '@testing-library/react';
import { type ChordsHarness, press, setUpChords } from '../../test/keyboardChordsHarness';
import hintStyles from './ChordHint.module.css';

const push = vi.fn();
// One instance, as the app router hands out: the layer must not re-subscribe per render.
const router = { push };

vi.mock('next/navigation', () => ({
    useRouter: () => router,
}));

const launch = await vi.hoisted(async () => (await import('@/test/launchSwitches')).launchSwitches());

vi.mock('@/config/launch', () => launch.module);

describe('<KeyboardChords>', () => {
    let chords: ChordsHarness;

    beforeEach(() => {
        chords = setUpChords();
        push.mockClear();
    });

    afterEach(() => {
        launch.reset();
        chords.restore();
    });

    it('should open the palette on ctrl+k', () => {
        chords.mount();
        press('k', { ctrlKey: true });

        expect(chords.onTogglePalette).toHaveBeenCalledTimes(1);
    });

    it('should open the palette on meta+k', () => {
        chords.mount();
        press('k', { metaKey: true });

        expect(chords.onTogglePalette).toHaveBeenCalledTimes(1);
    });

    it('should still reach the palette from inside an input', () => {
        chords.mount();

        const input = document.createElement('input');

        document.body.appendChild(input);
        press('k', { metaKey: true, target: input });

        expect(chords.onTogglePalette).toHaveBeenCalledTimes(1);
    });

    it('should open the shortcuts list on ?', () => {
        chords.mount();
        press('?');

        expect(chords.onOpenShortcuts).toHaveBeenCalledTimes(1);
    });

    it('should switch the theme on t', () => {
        chords.mount();
        press('t');

        expect(document.documentElement.dataset.theme).toBe('light');
    });

    it('should switch to the other language on l', () => {
        const replace = vi.fn();

        vi.stubGlobal('location', { pathname: '/services', search: '', hash: '', replace });
        chords.mount();
        press('l');
        vi.unstubAllGlobals();

        expect(replace).toHaveBeenCalledWith('/de/leistungen');
        expect(localStorage.getItem('sk-lang')).toBe('de');
    });

    it('should do nothing on l while German is off', () => {
        const replace = vi.fn();

        launch.german = false;
        vi.stubGlobal('location', { pathname: '/services', search: '', hash: '', replace });
        chords.mount();
        press('l');
        vi.unstubAllGlobals();

        expect(replace).not.toHaveBeenCalled();
        expect(localStorage.getItem('sk-lang')).toBeNull();
    });

    it('should jump to a section when g is followed by its chord', () => {
        const scrollIntoView = vi.fn();
        const section = document.createElement('section');

        section.id = 'work';
        section.scrollIntoView = scrollIntoView;
        document.body.appendChild(section);

        chords.mount();
        press('g');
        press('w');

        expect(scrollIntoView).toHaveBeenCalled();
    });

    it('should scroll to the top for the g h chord', () => {
        chords.mount();
        press('g');
        press('h');

        expect(chords.scrollTo).toHaveBeenCalledWith(expect.objectContaining({ top: 0 }));
    });

    it('should show the pending chord hint while g is armed', () => {
        const { container } = chords.mount();

        press('g');

        expect(container.firstElementChild?.classList.contains(hintStyles.on)).toBe(true);
    });

    it('should hide the chord hint again once the window expires', () => {
        const { container } = chords.mount();

        press('g');
        act(() => {
            vi.advanceTimersByTime(1500);
        });

        expect(container.firstElementChild?.classList.contains(hintStyles.on)).toBe(false);
    });

    it('should drop the chord after the arming window expires', () => {
        const scrollIntoView = vi.fn();
        const section = document.createElement('section');

        section.id = 'work';
        section.scrollIntoView = scrollIntoView;
        document.body.appendChild(section);

        chords.mount();
        press('g');
        act(() => {
            vi.advanceTimersByTime(1500);
        });
        press('w');

        expect(scrollIntoView).not.toHaveBeenCalled();
    });

    it('should move focus to the section it jumps to', () => {
        const section = document.createElement('section');

        section.id = 'work';
        section.scrollIntoView = vi.fn();
        document.body.appendChild(section);

        chords.mount();
        press('g');
        press('w');

        expect(section).toHaveFocus();
        expect(section).toHaveAttribute('tabindex', '-1');
    });

    it('should route to the homepage section when it is not on this page', () => {
        chords.mount();
        press('g');
        press('w');

        expect(push).toHaveBeenCalledWith('/#work');
    });

    it('should stop listening once unmounted', () => {
        chords.mount().unmount();
        press('t');

        expect(document.documentElement.dataset.theme).toBeUndefined();
    });
});
