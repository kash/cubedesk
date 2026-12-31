import {Combobox} from '@/components/ui/combobox';
import {fetchSessions} from '@/db/sessions/query';
import {useGeneral} from '@/util/hooks/useGeneral';
import React from 'react';

interface Props {
	value?: string;
	onChange: (sessionId?: string) => void;
	align?: 'start' | 'end';
}

export default function SessionFilter({value, onChange, align}: Props) {
	const mobile = useGeneral('mobile_mode');
	const options = fetchSessions().map((session) => ({
		value: session.id,
		text: session.name || 'Untitled session',
	}));

	return (
		<Combobox
			label="Session"
			align={align}
			triggerProps={{className: 'max-w-44 sm:max-w-52'}}
			searchable={!mobile}
			options={[{value: 'all', text: 'All sessions'}, ...options]}
			value={value || 'all'}
			onValueChange={(id) => onChange(id === 'all' ? undefined : id)}
		/>
	);
}
