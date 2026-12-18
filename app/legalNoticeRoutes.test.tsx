/**
 * Tests for the two legal notice routes, `/imprint` and `/de/impressum`: the
 * notice in the route's language while it is offered, a 404 while it is
 * switched off.
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { notFound } from 'next/navigation';
import { legalNoticeCopy } from '@/config/legalNotice';
import Imprint from './(en)/imprint/page';
import Impressum from './de/impressum/page';

// Hoisted with the mock below, which closes over it.
const { NOT_FOUND } = vi.hoisted(() => ({ NOT_FOUND: new Error('NEXT_NOT_FOUND') }));

vi.mock('next/navigation', () => ({
    notFound: vi.fn(() => {
        throw NOT_FOUND;
    }),
}));

// German on: the pages' metadata, built at import, names the twin.
const launch = await vi.hoisted(async () => (await import('@/test/launchSwitches')).launchSwitches());

vi.mock('@/config/launch', () => launch.module);

describe.each([
    ['/imprint', Imprint, legalNoticeCopy.en.title],
    ['/de/impressum', Impressum, legalNoticeCopy.de.title],
])('%s', (_path, Page, title) => {
    afterEach(() => {
        launch.reset();
        vi.clearAllMocks();
    });

    it('should show the legal notice in the route\'s language while it is offered', () => {
        // Act
        render(<Page />);

        // Assert
        expect(screen.getByRole('main')).toContainElement(screen.getByRole('heading', { level: 1, name: title }));
        expect(notFound).not.toHaveBeenCalled();
    });

    it('should answer 404 while the legal notice is switched off', () => {
        // Arrange
        launch.legalNotice = false;

        // Act & Assert: called directly, since React retries a render that throws.
        expect(() => Page({})).toThrow(NOT_FOUND);
        expect(notFound).toHaveBeenCalledOnce();
    });
});
