import {fetchSolve} from '@/db/solves/query';
import {updateSolveDb} from '@/db/solves/update';
import {Solve} from '@/types/solve';
import {cn} from '@/util/cn';
import React, {useCallback, useEffect, useRef} from 'react';

interface Props {
	solve: Pick<Solve, 'id' | 'notes'>;
	readOnly: boolean;
}

export default function NotesInfo({solve: {id, notes}, readOnly}: Props) {
	const pending = useRef<{timer: number; value: string} | null>(null);
	const save = useCallback(() => {
		if (!pending.current) return;
		const {timer, value} = pending.current;
		window.clearTimeout(timer);
		pending.current = null;
		const solve = fetchSolve(id);
		if (solve && (solve.notes ?? '') !== value) void updateSolveDb(solve, {notes: value});
	}, [id]);

	useEffect(() => {
		window.addEventListener('pagehide', save);
		return () => {
			window.removeEventListener('pagehide', save);
			save();
		};
	}, [save]);

	function handleChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
		window.clearTimeout(pending.current?.timer);
		pending.current = {value: e.currentTarget.value, timer: window.setTimeout(save, 350)};
	}

	return (
		<div className="relative">
			<textarea
				name="notes"
				aria-label="Notes"
				placeholder="No notes"
				defaultValue={notes ?? ''}
				readOnly={readOnly}
				onChange={handleChange}
				onBlur={save}
				rows={2}
				className={cn(
					'peer text-text block h-14 w-full resize-none rounded-md border border-transparent bg-transparent px-2 py-1.5 text-sm leading-5 transition-[border-color,background-color] duration-150 placeholder:text-transparent',
					{
						'hover:border-tmo-background/15 focus:border-tmo-background/40 focus:bg-tmo-background/3':
							!readOnly,
					},
				)}
			/>
			<span
				aria-hidden
				className="text-text/40 pointer-events-none absolute inset-0 hidden items-center justify-center text-sm italic transition-opacity duration-150 peer-placeholder-shown:flex peer-focus:opacity-0"
			>
				No notes
			</span>
		</div>
	);
}
