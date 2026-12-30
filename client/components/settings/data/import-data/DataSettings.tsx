import ConfirmDialog from '@/components/common/ConfirmDialog';
import ActionMenu from '@/components/common/inputs/ActionMenu';
import SettingRow from '@/components/settings/common/SettingRow';
import CsTimerExport from '@/components/settings/data/import-data/CsTimerExport';
import ImportData, {ImportDataType} from '@/components/settings/data/import-data/ImportData';
import {Button} from '@/components/ui/button';
import {Dialog, DialogContent} from '@/components/ui/dialog';
import {clearLocalData} from '@/db/persist/sync';
import {useSolveSyncState} from '@/db/persist/sync-status';
import {fetchSessions} from '@/db/sessions/query';
import {fetchSolves} from '@/db/solves/query';
import {useMe} from '@/util/hooks/useMe';
import {removeTypename} from '@/util/object';
import {toastError, toastSuccess} from '@/util/toast';
import {trpc} from '@/util/trpc';
import fileDownload from 'js-file-download';
import {CaretDown} from 'phosphor-react';
import React, {useEffect, useState} from 'react';
import {useHistory, useLocation} from 'react-router-dom';

export default function DataSettings() {
	const [importDataDialog, setImportDataDialog] = React.useState<React.ComponentProps<
		typeof ImportData
	> | null>(null);

	const [showCsTimerExport, setShowCsTimerExport] = useState(false);
	const syncing = useSolveSyncState() !== 'idle';
	const me = useMe();
	const location = useLocation();
	const history = useHistory();

	useEffect(() => {
		const params = new URLSearchParams(location.search);
		if (me && params.get('import') === 'cstimer') {
			setImportDataDialog({importType: ImportDataType.CS_TIMER});
			params.delete('import');
			history.replace({...location, search: params.toString() ? `?${params}` : ''});
		}
	}, [me, location, history]);

	async function resetSettings() {
		try {
			await trpc.setting.reset.mutate();
			window.location.reload();
		} catch (e) {
			toastError((e as Error).message);
		}
	}

	function openImportDialog(importType: ImportDataType) {
		setImportDataDialog({importType: importType});
	}

	async function hardReload() {
		try {
			await clearLocalData();
			window.location.reload();
		} catch (e) {
			console.error(e);
		}
	}

	function exportData() {
		const sessions = fetchSessions().map((s) => removeTypename({...s}));
		const solves = fetchSolves({
			from_timer: true,
		}).map((s) => removeTypename({...s}));

		const data = JSON.stringify({
			sessions,
			solves,
		});

		const filename = `cubedesk_data_${new Date().toLocaleString().replace(/,\s|\s|\/|:|_/g, '_')}.txt`;

		fileDownload(data, filename);

		toastSuccess('CubeDesk backup downloaded');
	}

	return (
		<>
			<>
				<SettingRow
					loggedInOnly
					title="Hard reload"
					description="If your data or settings seem out of sync, you can do a hard reload to re-sync with the database."
				>
					<Button variant="secondary" onClick={hardReload}>
						{'Hard reload'}
					</Button>
				</SettingRow>
				<SettingRow
					loggedInOnly
					title="Export solve & session data"
					description="Save a CubeDesk backup or export your timer solves to csTimer."
				>
					<ActionMenu
						text="Export data"
						disabled={syncing}
						options={[
							{text: 'CubeDesk backup', onClick: exportData},
							{text: 'Export to csTimer', onClick: () => setShowCsTimerExport(true)},
						]}
					/>
				</SettingRow>
				<SettingRow
					loggedInOnly
					title="Import data"
					description="Import solves and sessions from csTimer, Twisty Timer, Acubemy, or CubeDesk."
				>
					<ActionMenu
						text="Import data"
						icon={<CaretDown weight="bold" />}
						options={[
							{
								text: 'Import from csTimer',
								onClick: () => openImportDialog(ImportDataType.CS_TIMER),
							},
							{
								text: 'Import from Twisty Timer',
								onClick: () => openImportDialog(ImportDataType.TWISTY_TIMER),
							},
							{
								text: 'Import from Acubemy',
								onClick: () => openImportDialog(ImportDataType.ACUBEMY),
							},
							{
								text: 'Import from CubeDesk',
								onClick: () => openImportDialog(ImportDataType.CUBEDESK),
							},
						]}
					/>
				</SettingRow>
				<SettingRow
					loggedInOnly
					title="Reset settings"
					description="Reset everything in the settings to default values (except for custom event types)"
				>
					<ConfirmDialog
						{...{
							description:
								'Be careful here. You are about to reset your settings to the default values. Custom event types will not be affected.',
							title: 'Reset settings',
							buttonText: 'Reset settings',
							triggerAction: resetSettings,
						}}
					>
						<Button variant="destructive">{'Reset settings'}</Button>
					</ConfirmDialog>
				</SettingRow>
			</>
			<Dialog open={showCsTimerExport} onOpenChange={setShowCsTimerExport}>
				{showCsTimerExport && <CsTimerExport onClose={() => setShowCsTimerExport(false)} />}
			</Dialog>
			<Dialog
				open={importDataDialog !== null}
				onOpenChange={(open) => {
					if (!open) {
						setImportDataDialog(null);
					}
				}}
			>
				{importDataDialog && (
					<DialogContent>
						<ImportData {...importDataDialog} />
					</DialogContent>
				)}
			</Dialog>
		</>
	);
}
