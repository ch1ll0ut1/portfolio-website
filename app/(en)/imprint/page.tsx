import { FC } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { LEGAL_NOTICE_LIVE } from '@/config/launch';
import { LegalNoticePage } from '@/components/legalNotice/LegalNoticePage';
import { legalNoticeMetadata } from '@/components/legalNotice/legalNoticeMetadata';

export const metadata: Metadata = legalNoticeMetadata('en');

/** The legal notice in English, the twin of `/de/impressum`; a 404 while it is switched off (`LEGAL_NOTICE_LIVE`). */
const Imprint: FC = () => {
    if (!LEGAL_NOTICE_LIVE) {
        notFound();
    }

    return <LegalNoticePage locale="en" />;
};

export default Imprint;
