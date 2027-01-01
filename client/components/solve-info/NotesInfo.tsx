import {fetchSolve} from '@/db/solves/query';
import {updateSolveDb} from '@/db/solves/update';
import {Solve} from '@/types/solve';
import {cn} from '@/util/cn';
import {NotePencil} from 'phosphor-react';
import React, {useCallback, useEffect, useRef} from 'react';

interface Props {
	solve: Pick<Solve, 'id' | 'notes'>;
	readOnly: boolean;
	inline?: boolean;
}

export default function NotesInfo({solve: {id, notes}, readOnly, inline}: Props) {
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
		<label
			className={cn('relative', {
				'border-tmo-background/15 text-text/60 focus-within:text-text flex items-start gap-2.5 border-t py-4':
					inline,
				block: !inline,
			})}
		>
			{inline && <NotePencil aria-hidden className="mt-0.5 size-4 shrink-0" />}
			<textarea
				name="notes"
				aria-label="Notes"
				placeholder={inline ? 'Add a note…' : 'No notes'}
				defaultValue={notes ?? ''}
				readOnly={readOnly}
				onChange={handleChange}
				onBlur={save}
				rows={inline ? 1 : 2}
				className={cn(
					'peer text-text block w-full resize-none bg-transparent text-sm leading-5',
					{
						'placeholder:text-text/60 field-sizing-content max-h-32 min-h-5 min-w-0 p-0':
							inline,
						'h-14 rounded-md border border-transparent px-2 py-1.5 transition-[border-color,background-color] duration-150 placeholder:text-transparent':
							!inline,
						'hover:border-tmo-background/15 focus:border-tmo-background/40 focus:bg-tmo-background/3':
							!inline && !readOnly,
					},
				)}
			/>
			{!inline && (
				<span
					aria-hidden
					className="text-text/40 pointer-events-none absolute inset-0 hidden items-center justify-center text-sm italic transition-opacity duration-150 peer-placeholder-shown:flex peer-focus:opacity-0"
				>
					No notes
				</span>
			)}
		</label>
	);
}
