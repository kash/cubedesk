import {reactState} from '@/@types/react';
import CsTimerInstructions from '@/components/settings/data/import-data/instructions/CsTimerInstructions';
import CubeDeskInstructions from '@/components/settings/data/import-data/instructions/CubeDeskInstructions';
import {parseAcubemyData} from '@/components/settings/data/import-data/parse-data/acubemy';
import {parseCsTimerData} from '@/components/settings/data/import-data/parse-data/cstimer';
import {parseCubeDeskData} from '@/components/settings/data/import-data/parse-data/cubedesk';
import {parseTwistyTimerData} from '@/components/settings/data/import-data/parse-data/twistytimer';
import ProcessData from '@/components/settings/data/import-data/ProcessData';
import ReviewImport from '@/components/settings/data/import-data/ReviewImport';
import {DialogContent, DialogHeader} from '@/components/ui/dialog';
import {SessionInput} from '@/types/session';
import {SolveInput} from '@/types/solve';
import React, {createContext, ReactNode, useState} from 'react';

export enum ImportDataType {
	CS_TIMER = 'cstimer',
	TWISTY_TIMER = 'twistytimer',
	ACUBEMY = 'acubemy',
	CUBEDESK = 'cubedesk',
}

export interface ImportableData {
	solves: SolveInput[];
	sessions: SessionInput[];
	sessionIdEventTypeMap?: Record<string, string>;
	sourceTypes?: Record<string, string>;
}

export interface IImportDataContext {
	// State
	file: File;
	setFile: reactState<File>;
	eventType: string;
	setEventType: reactState<string>;
	importableData: ImportableData | null;
	setImportableData: reactState<ImportableData | null>;
	importLocked: boolean;
	setImportLocked: reactState<boolean>;
	importing: boolean;
	setImporting: reactState<boolean>;

	// More
	timerImportData: TimerImportData;
	importType: ImportDataType;
}

export interface TimerImportData {
	name: string;
	getImportableData: (txt: string, context: IImportDataContext) => ImportableData;
	acceptedFileTypes: string[];
	instructions: ReactNode;
	preImportCheck?: (context: IImportDataContext) => boolean;
}

export const ImportDataContext = createContext<IImportDataContext>(null as any);

export interface ImportResult {
	savedSolves: number;
	savedSessions: number;
}

interface Props {
	importType: ImportDataType;
	onImported?: (result: ImportResult) => void;
}

export default function ImportData(props: Props) {
	const {importType} = props;

	const [file, setFile] = useState<File>(null as any);
	const [importableData, setImportableData] = useState<ImportableData | null>(null);
	const [eventType, setEventType] = useState<string>('');
	const [importing, setImporting] = useState<boolean>(false);
	const [importLocked, setImportLocked] = useState(false);

	let timerImportData: TimerImportData;
	switch (importType) {
		case ImportDataType.CS_TIMER:
			timerImportData = {
				name: 'csTimer',
				getImportableData: parseCsTimerData,
				acceptedFileTypes: ['.txt', '.json'],
				instructions: <CsTimerInstructions />,
			};
			break;
		case ImportDataType.TWISTY_TIMER:
			timerImportData = {
				name: 'Twisty Timer',
				getImportableData: parseTwistyTimerData,
				acceptedFileTypes: ['.txt'],
				instructions: (
					<ol className="text-text/85 list-decimal space-y-2 pl-5">
						<li>
							In Twisty Timer, open the menu and tap <strong>Export/Import</strong>.
						</li>
						<li>
							Choose <strong>Export → For backup</strong> to include all puzzles,
							categories, penalties and notes.
						</li>
						<li>
							Save the <strong>.txt</strong> file to Downloads or Google Drive, then
							select it below.
						</li>
					</ol>
				),
			};
			break;
		case ImportDataType.ACUBEMY:
			timerImportData = {
				name: 'Acubemy',
				getImportableData: parseAcubemyData,
				acceptedFileTypes: ['.json', '.csv'],
				instructions: (
					<p className="text-text/85">
						Choose a JSON or CSV export from Acubemy. Sessions default to 3×3. You can
						change the event for each session before importing.
					</p>
				),
			};
			break;
		case ImportDataType.CUBEDESK:
			timerImportData = {
				name: 'CubeDesk',
				getImportableData: parseCubeDeskData,
				acceptedFileTypes: ['.txt', '.json'],
				instructions: <CubeDeskInstructions />,
			};
			break;
	}

	const context: IImportDataContext = {
		file,
		setFile,
		eventType,
		importableData,
		setImportableData,
		importLocked,
		setImportLocked,
		importing,
		setImporting,
		setEventType,
		importType,
		timerImportData,
	};

	return (
		<ImportDataContext.Provider value={context}>
			<DialogContent
				hideCloseButton={importing}
				closeOnEscape={!importing}
				aria-describedby={undefined}
			>
				<DialogHeader
					title={
						<>
							Import data from{' '}
							<span className="text-secondary">{timerImportData.name}</span>
						</>
					}
				/>
				{importableData ? (
					<ReviewImport data={importableData} onImported={props.onImported} />
				) : (
					<>
						{timerImportData.instructions}
						<ProcessData />
					</>
				)}
			</DialogContent>
		</ImportDataContext.Provider>
	);
}
