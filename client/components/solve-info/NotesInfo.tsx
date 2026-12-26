import {AutosizeTextarea} from '@/components/ui/textarea';
import {Solve} from '@/types/solve';
import {useInput} from '@/util/hooks/useInput';
import React from 'react';

interface Props {
	editMode?: boolean;
	solve: Pick<Solve, 'notes'>;
	handleChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
}

export default function NotesInfo(props: Props) {
	const {solve, editMode, handleChange} = props;

	const [notes, setNotes] = useInput(solve.notes);

	let notesBody = <p className="text-text my-[7px] w-full p-0 text-left opacity-90">{notes}</p>;
	if (!notes) {
		notesBody = (
			<i className="text-text w-full text-center opacity-70">No notes for this solve</i>
		);
	}

	return (
		<div className="flex w-full justify-center">
			{editMode ? (
				<AutosizeTextarea
					value={notes || ''}
					name="notes"
					onChange={(e) => {
						setNotes(e);
						handleChange(e);
					}}
					aria-label={'Notes'}
				/>
			) : (
				notesBody
			)}
		</div>
	);
}
