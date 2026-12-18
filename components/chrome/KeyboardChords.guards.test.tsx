/**
 * Tests for what keeps the page's keyboard shortcuts from firing.
 *
 * The rule worth protecting is that a single-letter shortcut never fires while
 * the user is typing — the hero headline is a real editor, so a `g` that
 * scrolled the page away mid-sentence would be a bug the user cannot undo.
 * What each shortcut does is in KeyboardChords.test.tsx.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from '@testing-library/react';
import { type ChordsHarness, press, setUpChords } from '../../test/keyboardChordsHarness';
import { setPreference } from './preferences';

const push = vi.fn();
// One instance, as the app router hands out: the layer must not re-subscribe per render.
const router = { push };

vi.mock('next/navigation', () => ({
    useRouter: () => router,
}));

const launch = await vi.hoisted(async () => (await import('@/test/launchSwitches')).launchSwitches());

vi.mock('@/config/launch', () => launch.module);

describe('<KeyboardChords> guards', () => {
    let chords: ChordsHarness;

    beforeEach(() => {
        chords = setUpChords();
        push.mockClear();
    });

    afterEach(() => {
        launch.reset();
        chords.restore();
    });

    it('should ignore a chord typed into an input', () => {
        const scrollIntoView = vi.fn();
        const input = document.createElement('input');
        const section = document.createElement('section');

        section.id = 'work';
        section.scrollIntoView = scrollIntoView;
        document.body.append(input, section);

        chords.mount();
        press('g', { target: input });
        press('w', { target: input });

        expect(scrollIntoView).not.toHaveBeenCalled();
    });

    it('should ignore t typed into a textarea', () => {
        const area = document.createElement('textarea');

        document.body.appendChild(area);

        chords.mount();
        press('t', { target: area });

        expect(document.documentElement.dataset.theme).toBeUndefined();
    });

    it('should ignore t typed into a contenteditable element', () => {
        const editor = document.createElement('div');

        Object.defineProperty(editor, 'isContentEditable', { value: true });
        document.body.appendChild(editor);

        chords.mount();
        press('t', { target: editor });

        expect(document.documentElement.dataset.theme).toBeUndefined();
    });

    it('should ignore a shortcut pressed with a modifier held', () => {
        chords.mount();
        press('t', { ctrlKey: true });
        press('t', { altKey: true });

        expect(document.documentElement.dataset.theme).toBeUndefined();
    });

    it('should stand down while an overlay is open', () => {
        chords.mount(true);
        press('t');
        press('?');

        expect(document.documentElement.dataset.theme).toBeUndefined();
        expect(chords.onOpenShortcuts).not.toHaveBeenCalled();
    });

    it('should ignore auto-repeated key presses', () => {
        chords.mount();
        press('t', { repeat: true });
        press('k', { metaKey: true, repeat: true });

        expect(document.documentElement.dataset.theme).toBeUndefined();
        expect(chords.onTogglePalette).not.toHaveBeenCalled();
    });

    describe('with single-key shortcuts switched off', () => {
        beforeEach(() => {
            setPreference('singleKeyShortcuts', false);
        });

        it('should ignore t, l, ? and the g chords', () => {
            const scrollIntoView = vi.fn();
            const section = document.createElement('section');

            section.id = 'work';
            section.scrollIntoView = scrollIntoView;
            document.body.appendChild(section);

            chords.mount();
            press('t');
            press('l');
            press('?');
            press('g');
            press('w');

            expect(localStorage.getItem('sk-lang')).toBeNull();

            expect(document.documentElement.dataset.theme).toBeUndefined();
            expect(chords.onOpenShortcuts).not.toHaveBeenCalled();
            expect(scrollIntoView).not.toHaveBeenCalled();
        });

        it('should keep the command menu shortcut working', () => {
            chords.mount();
            press('k', { metaKey: true });

            expect(chords.onTogglePalette).toHaveBeenCalledTimes(1);
        });

        it('should remember the choice across visits', () => {
            expect(localStorage.getItem('sk-single-key-shortcuts')).toBe('off');
        });

        it('should pick the shortcuts back up once switched on again', () => {
            chords.mount();
            act(() => {
                setPreference('singleKeyShortcuts', true);
            });
            press('t');

            expect(document.documentElement.dataset.theme).toBe('light');
        });
    });
});
