import {getMatchPath} from '@/components/play/helpers/links';
import {ReportWithCreator} from '@/types/report';
import {ArrowSquareOut} from 'phosphor-react';
import React from 'react';

export default function ReportReason({reason, match}: Pick<ReportWithCreator, 'reason' | 'match'>) {
	return (
		<>
			{reason || 'No reason provided'}
			{match?.spectate_code && (
				<a
					className="text-primary mt-1 flex w-fit items-center gap-1 text-sm font-medium hover:underline"
					href={getMatchPath(match.spectate_code)}
					target="_blank"
					rel="noopener noreferrer"
				>
					View 1v1 match <ArrowSquareOut aria-hidden="true" />
				</a>
			)}
		</>
	);
}
