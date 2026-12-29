import {
	csTimerSessions,
	exportCsTimerData,
} from '@/components/settings/data/import-data/parse-data/cstimer';
import SolveSummary, {countLabel} from '@/components/settings/data/import-data/SolveSummary';
import {Button} from '@/components/ui/button';
import {DialogContent, DialogHeader} from '@/components/ui/dialog';
import {fetchSessions} from '@/db/sessions/query';
import {fetchSolves} from '@/db/solves/query';
import {getEventTypeName} from '@/util/cubes/util';
import fileDownload from 'js-file-download';
import {DownloadSimple} from 'phosphor-react';
import React, {useState} from 'react';

export default function CsTimerExport({onClose}: {onClose: () => void}) {
	const [sessions] = useState(() =>
		csTimerSessions(fetchSessions(), fetchSolves({from_timer: true})).map((group) => {
			const event = getEventTypeName(group.event) || group.event || 'Unknown event';
			const name =
				group.mixed || group.scrType === 'input' ? `${group.name} – ${event}` : group.name;
			return {...group, event, name};
		}),
	);
	const count = sessions.reduce((sum, session) => sum + session.solves.length, 0);

	function download() {
		fileDownload(
			exportCsTimerData(sessions),
			`cstimer_${new Date().toISOString().slice(0, 10)}.txt`,
		);
		onClose();
	}

	return (
		<DialogContent>
			<DialogHeader
				title="Export to csTimer"
				description="Each event in a mixed session gets its own csTimer session. Empty sessions are left out."
			/>
			{sessions.length ? (
				<>
					<div className="divide-tmo-module/15 border-tmo-module/15 max-h-[45vh] divide-y overflow-y-auto border-y">
						{sessions.map(({name, event, scrType, solves}, index) => (
							<div className="space-y-1 py-3" key={index}>
								<div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm">
									<span className="font-medium wrap-anywhere">{name}</span>
									<span className="text-text/70">
										{event} · {scrType}
									</span>
								</div>
								<SolveSummary solves={solves} />
								{scrType === 'input' && (
									<div className="text-warning text-xs">
										No matching csTimer event. This session will use external
										scrambles.
									</div>
								)}
							</div>
						))}
					</div>
					<p className="text-text/75 my-4 text-sm">
						To keep your existing csTimer data, choose{' '}
						<strong>Import session(s) from other timers</strong> in csTimer. Import from
						file replaces your local data.
					</p>
					<div className="flex flex-wrap items-center justify-between gap-3">
						<span className="font-medium">
							{countLabel(count, 'solve')} · {countLabel(sessions.length, 'session')}
						</span>
						<Button onClick={download}>
							<DownloadSimple /> Download .txt
						</Button>
					</div>
				</>
			) : (
				<p>There are no timer solves to export.</p>
			)}
		</DialogContent>
	);
}
