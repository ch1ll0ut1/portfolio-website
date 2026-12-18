import { FC } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { LEGAL_NOTICE_LIVE } from '@/config/launch';
import { LegalNoticePage } from '@/components/legalNotice/LegalNoticePage';
import { legalNoticeMetadata } from '@/components/legalNotice/legalNoticeMetadata';

export const metadata: Metadata = legalNoticeMetadata('de');

/** Das Impressum, the twin of `/imprint`; a 404 while it is switched off (`LEGAL_NOTICE_LIVE`). */
const Impressum: FC = () => {
    if (!LEGAL_NOTICE_LIVE) {
        notFound();
    }

    return <LegalNoticePage locale="de" />;
};

export default Impressum;
