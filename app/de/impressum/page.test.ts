/**
 * Tests for the /de/impressum route: the legal notice while it is offered, a 404
 * while it is switched off.
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import { notFound } from 'next/navigation';
import { LegalNoticePage } from '@/components/legalNotice/LegalNoticePage';
import Impressum from './page';

// Hoisted with the mock below, which closes over it.
const { NOT_FOUND } = vi.hoisted(() => ({ NOT_FOUND: new Error('NEXT_NOT_FOUND') }));

vi.mock('next/navigation', () => ({
    notFound: vi.fn(() => {
        throw NOT_FOUND;
    }),
}));

const launch = vi.hoisted(() => ({ legalNotice: true }));

vi.mock('@/config/launch', () => ({
    // Read by the page's metadata, which is built at import.
    GERMAN_LIVE: true,
    get LEGAL_NOTICE_LIVE() {
        return launch.legalNotice;
    },
}));

describe('/de/impressum', () => {
    afterEach(() => {
        launch.legalNotice = true;
        vi.clearAllMocks();
    });

    it('should show the legal notice in its language while it is offered', () => {
        // Act
        const page = Impressum({});

        // Assert
        expect(page).toMatchObject({ type: LegalNoticePage, props: { locale: 'de' } });
        expect(notFound).not.toHaveBeenCalled();
    });

    it('should answer 404 while the legal notice is switched off', () => {
        // Arrange
        launch.legalNotice = false;

        // Act & Assert
        expect(() => Impressum({})).toThrow(NOT_FOUND);
        expect(notFound).toHaveBeenCalledOnce();
    });
});
