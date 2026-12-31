import {
	DocCallout,
	DocCode,
	DocHeading,
	DocLink,
	DocList,
	DocParagraph,
	DocTitle,
} from '@/components/docs/prose';
import React from 'react';

export default function MigrateFromCsTimer() {
	return (
		<>
			<DocTitle lead="You can bring your whole csTimer history to CubeDesk in a couple of minutes. Your sessions, times, penalties, scrambles, and comments all come with you.">
				How to migrate from csTimer to CubeDesk
			</DocTitle>

			<DocCallout>
				You need a CubeDesk account to import solves.{' '}
				<DocLink to="/signup">Sign up for free</DocLink> or{' '}
				<DocLink to="/login">log in</DocLink> before you start.
			</DocCallout>

			<DocHeading id="export-from-cstimer">Step 1: Export your data from csTimer</DocHeading>
			<DocList ordered>
				<li>
					Go to <DocLink to="https://cstimer.net">cstimer.net</DocLink> in the browser you
					normally use csTimer in. csTimer saves your times in that browser, so use the
					same one.
				</li>
				<li>
					Click the <strong>Export</strong> icon next to the Settings button.
				</li>
				<li>
					Click <strong>Export to file</strong>. csTimer downloads a{' '}
					<DocCode>.txt</DocCode> file with all of your sessions and solves.
				</li>
			</DocList>

			<DocHeading id="import-into-cubedesk">Step 2: Import the file into CubeDesk</DocHeading>
			<DocList ordered>
				<li>
					Go to <DocLink to="/settings/data?import=cstimer">Settings → Data</DocLink>.
				</li>
				<li>
					Under <strong>Import data</strong>, choose <strong>Import from csTimer</strong>.
				</li>
				<li>
					Drag and drop the <DocCode>.txt</DocCode> file from csTimer into the window, or
					click to select it.
				</li>
			</DocList>

			<DocHeading id="review-and-import">Step 3: Review and import</DocHeading>
			<DocParagraph>
				Check the solve count, penalties and personal best for each session before you
				import. You can make changes here.
			</DocParagraph>
			<DocList>
				<li>Rename a session</li>
				<li>Change the puzzle type for a session</li>
				<li>Remove a session and its solves so they aren&apos;t imported</li>
			</DocList>
			<DocParagraph>
				CubeDesk matches each session to an event using its csTimer scramble type. If
				CubeDesk doesn&apos;t recognize a type, choose an event or remove that session. When
				everything looks right, click <strong>Import data</strong>. When the import
				finishes, CubeDesk takes you to the <DocLink to="/solves">Solves</DocLink> page, where
				you can filter by session or select <strong>Manage Sessions</strong>.
			</DocParagraph>

			<DocHeading id="what-gets-imported">What gets imported</DocHeading>
			<DocList>
				<li>Selected sessions, with their names and relative order</li>
				<li>Solve times and any phase splits</li>
				<li>+2 and DNF penalties</li>
				<li>Scrambles</li>
				<li>Comments, which become the solve&apos;s notes in CubeDesk</li>
				<li>The date and time of each solve</li>
			</DocList>
			<DocParagraph>
				Inspection times and your csTimer settings aren&apos;t imported. You can set up your
				timer preferences in <DocLink to="/settings/timer">Settings → Timer</DocLink>.
			</DocParagraph>

			<DocHeading id="existing-data">What happens to my existing CubeDesk solves?</DocHeading>
			<DocParagraph>
				CubeDesk adds new sessions after your existing ones.{' '}
				<strong>Skip duplicate solves</strong> is on by default. A solve matches when its
				event, start time, raw time and scramble are the same. CubeDesk keeps your existing
				notes and penalties. Solves without a start time are always included.
			</DocParagraph>

			<DocHeading id="troubleshooting">Troubleshooting</DocHeading>
			<DocList>
				<li>
					If you see <strong>&quot;Could not parse csTimer data&quot;</strong>, the file
					may have changed after downloading. Export it again with{' '}
					<strong>Export to file</strong> and upload the new file without opening or
					editing it.
				</li>
				<li>
					<strong>&quot;Import failed. No data was saved.&quot;</strong>: the import runs
					all at once, so if anything goes wrong, nothing is saved and you can safely try
					again.
				</li>
				<li>
					<strong>My csTimer sessions are empty</strong>: csTimer stores times in the
					browser where you used it. Export from the same browser and device where you did
					your solves.
				</li>
			</DocList>

			<DocHeading id="backups">Backing up your CubeDesk data</DocHeading>
			<DocParagraph>
				You can download a copy of all your CubeDesk solves and sessions at any time. Go to{' '}
				<DocLink to="/settings/data">Settings → Data</DocLink> and click{' '}
				<strong>Export data → CubeDesk backup</strong>. To restore it later, choose{' '}
				<strong>Import data → Import from CubeDesk</strong>. To take your solves back to
				csTimer, choose <strong>Export data → Export to csTimer</strong>.
			</DocParagraph>
		</>
	);
}
