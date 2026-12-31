import ManageSessionsDialog from '@/components/sessions/ManageSessionsDialog';
import {Combobox} from '@/components/ui/combobox';
import {fetchSessionById, fetchSessions} from '@/db/sessions/query';
import {setCurrentSession, setEventType} from '@/db/settings/update';
import {fetchLastEventTypeForSession} from '@/db/solves/query';
import {Session} from '@/types/session';
import {useSessionDb} from '@/util/hooks/useSessionDb';
import {useSettings} from '@/util/hooks/useSettings';
import {Folders} from 'phosphor-react';
import React, {useState} from 'react';

interface Props {
	stateless?: boolean;
	hideSessionName?: boolean; // Will just show "Session"
	searchable?: boolean;
	onChange?: (session: Session) => void;
}

export default function SessionPicker(props: Props) {
	useSessionDb();
	const sessionId = useSettings('session_id');

	const [managing, setManaging] = useState(false);
	const [localSessionId, setLocalSessionId] = useState<string>();
	const {onChange, hideSessionName, stateless, searchable} = props;
	const selectedSession = fetchSessionById((stateless ? localSessionId : sessionId) || '');

	const options = fetchSessions().map((session) => ({value: session.id, text: session.name}));

	function switchSession(session: Session) {
		setLocalSessionId(session.id);
		if (onChange) {
			onChange(session);
		}

		if (stateless) {
			return;
		}

		setCurrentSession(session.id);

		const lastEventType = fetchLastEventTypeForSession(session.id);
		setEventType(lastEventType || '333');
	}

	let sessionName = 'Select Session';
	if (selectedSession && !hideSessionName) {
		sessionName = selectedSession.name;
	}

	return (
		<div>
			<Combobox
				label="Session"
				searchable={searchable}
				value={selectedSession?.id || ''}
				text={sessionName}
				options={options}
				onValueChange={(id) => {
					const session = fetchSessionById(id);
					if (session) switchSession(session);
				}}
				footerAction={
					stateless
						? undefined
						: {
								label: (
									<>
										<Folders />
										Manage Sessions
									</>
								),
								onSelect: () => setManaging(true),
							}
				}
			/>
			<ManageSessionsDialog open={managing} onOpenChange={setManaging} />
		</div>
	);
}
