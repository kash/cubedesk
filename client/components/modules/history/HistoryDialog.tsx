import Checkbox from '@/components/common/Checkbox';
import Emblem from '@/components/common/Emblem';
import History from '@/components/modules/history/History';
import SolvesText from '@/components/modules/solves-text/SolvesText';
import {Button} from '@/components/ui/button';
import {PublishedSolve, Solve} from '@/types/solve';
import {PublicUserAccount} from '@/types/user';
import {getEventTypeInfoById} from '@/util/cubes/util';
import {useToggle} from '@/util/hooks/useToggle';
import {getTimeString} from '@/util/time';
import {AlignLeft} from 'phosphor-react';
import React, {useMemo} from 'react';

interface Props {
	solves: Solve[] | PublishedSolve[];
	publicUser?: PublicUserAccount;
	description: string;
	time?: number;
	disabled?: boolean;
	showAsText?: boolean;
	preserveOrder?: boolean;
}

export default function HistoryDialog(props: Props) {
	const {description, disabled, time, showAsText} = props;
	const [showText, toggleShowText] = useToggle(showAsText);
	const [reverseOrder, toggleReverseOrder] = useToggle(false);
	const timeString = time != null ? getTimeString(time) : '';

	const solves = useMemo(() => {
		if (props.preserveOrder) return props.solves;
		return [...props.solves].sort((a, b) => (b.started_at ?? 0) - (a.started_at ?? 0));
	}, [props.solves, props.preserveOrder]);

	const eventTypes = useMemo(() => {
		const types = new Set<string>();
		for (const solve of solves) {
			types.add(solve.event_type);
		}

		const output: string[] = [];
		for (const type of types) {
			const cubeName = getEventTypeInfoById(type)?.name ?? type;
			output.push(cubeName);
		}

		return output;
	}, [solves]);

	const lastSolve = solves[solves.length - 1];

	let body;
	if (showText) {
		body = (
			<SolvesText
				hideNotes={!!props.publicUser}
				reverseOrder={reverseOrder}
				description={description}
				time={time}
				solves={solves}
			/>
		);
	} else {
		body = (
			<History
				publicUser={props.publicUser}
				reverseOrder={reverseOrder}
				disabled={disabled}
				solves={solves}
				listClassName="max-h-[500px]"
			/>
		);
	}

	let timeBody;
	if (time && timeString) {
		timeBody = (
			<>
				: <span className="text-secondary">{timeString}</span>
			</>
		);
	}

	return (
		<div className="relative flex flex-col items-center pt-[50px]">
			<div className="absolute top-0 left-0">
				<Button variant="default" onClick={() => toggleShowText()}>
					{showText ? 'View as list' : 'View as text'}
					<AlignLeft />
				</Button>
			</div>
			<div className="flex w-full flex-col items-start">
				<h2 className="mb-0.5 capitalize">
					{description}
					{timeBody}
				</h2>
				<p className="text-[1.1rem]">
					{new Date(lastSolve.started_at ?? 0).toLocaleDateString()}
				</p>
				<div>
					{eventTypes.map((ct) => (
						<Emblem key={ct} text={ct} />
					))}
				</div>
			</div>
			<div className="mt-10 w-full">
				<Checkbox
					text="Reverse order"
					checked={reverseOrder}
					onCheckedChange={toggleReverseOrder}
				/>
				{body}
			</div>
		</div>
	);
}
