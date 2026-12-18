'use client';

import { type FC, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { GERMAN_LIVE } from '@/config/launch';
import { chordSections } from '@/config/sections';
import { otherLocale } from '@/lib/i18n/locale';
import { useLocale } from '@/lib/i18n/LocaleContext';
import { ChordHint } from './ChordHint';
import { isEditingTarget } from './isEditingTarget';
import { switchLanguage } from './languageStore';
import { usePreference } from './preferences';
import { scrollToSection } from './scrollToSection';
import { toggleTheme } from './themeStore';

/** How long a `g` stays armed before it gives up. */
const CHORD_MS = 1400;

interface Props {
    /** True while the palette or the shortcuts list is open; page keys stand down. */
    overlayOpen: boolean;
    onTogglePalette: () => void;
    onOpenShortcuts: () => void;
}

/**
 * The page's keyboard layer: one document handler for ⌘K, `t`, `l`, `?` and the
 * `g` chords.
 *
 * Single-letter shortcuts are only safe because every path checks the event
 * target first — a `g` typed into the hero's editor must stay a `g`. They can
 * also be switched off altogether (WCAG 2.1.4, for speech-input users), which
 * leaves ⌘K working, since that is how the switch is reached. Held keys are
 * ignored: auto-repeat would flip the theme back and forth or toggle the
 * palette open and shut. `l` does nothing while German is off (`GERMAN_LIVE`).
 */
export const KeyboardChords: FC<Props> = ({ overlayOpen, onTogglePalette, onOpenShortcuts }) => {
    const router = useRouter();
    const locale = useLocale();
    const singleKeys = usePreference('singleKeyShortcuts');
    const [armed, setArmed] = useState(false);
    const armedRef = useRef(false);
    const timerRef = useRef(0);

    useEffect(() => {
        const disarm = () => {
            armedRef.current = false;
            setArmed(false);
            window.clearTimeout(timerRef.current);
        };

        const arm = () => {
            armedRef.current = true;
            setArmed(true);
            window.clearTimeout(timerRef.current);
            timerRef.current = window.setTimeout(disarm, CHORD_MS);
        };

        const navigate = (href: string) => {
            router.push(href);
        };

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.repeat) {
                return;
            }

            const modifier = event.metaKey || event.ctrlKey;

            // The palette's own shortcut is the one thing that works from
            // inside an input, since it is how you leave the input.
            if (modifier && !event.altKey && event.key.toLowerCase() === 'k') {
                event.preventDefault();
                disarm();
                onTogglePalette();

                return;
            }

            if (!singleKeys || overlayOpen || modifier || event.altKey || isEditingTarget(event.target)) {
                return;
            }

            const key = event.key.toLowerCase();

            if (armedRef.current) {
                disarm();

                const section = chordSections.find(candidate => candidate.chord === key);

                if (section) {
                    event.preventDefault();
                    scrollToSection(section.id, navigate, locale);
                }

                return;
            }

            if (event.key === '?') {
                event.preventDefault();
                onOpenShortcuts();
            }
            else if (key === 't' && !event.shiftKey) {
                toggleTheme();
            }
            else if (key === 'l' && !event.shiftKey && GERMAN_LIVE) {
                switchLanguage(otherLocale(locale));
            }
            else if (key === 'g' && !event.shiftKey) {
                arm();
            }
        };

        document.addEventListener('keydown', handleKeyDown);

        return () => {
            document.removeEventListener('keydown', handleKeyDown);
            window.clearTimeout(timerRef.current);
        };
    }, [overlayOpen, onTogglePalette, onOpenShortcuts, router, locale, singleKeys]);

    return <ChordHint armed={armed} />;
};
