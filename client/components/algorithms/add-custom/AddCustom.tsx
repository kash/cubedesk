import type {trpc} from '@/util/trpc';
import CubeBuilder from '@/components/algorithms/add-custom/CubeBuilder';
import {invertAlgorithm} from '@/components/algorithms/util/invert';
import Checkbox from '@/components/common/Checkbox';
import HorizontalLine from '@/components/common/HorizontalLine';
import HorizontalNav from '@/components/common/HorizontalNav';
import ButtonError from '@/components/common/inputs/Error';
import Loading from '@/components/common/Loading';
import {Button} from '@/components/ui/button';
import {DialogHeader} from '@/components/ui/dialog';
import {Field, FieldDescription, FieldLabel} from '@/components/ui/field';
import {Input} from '@/components/ui/input';
import {Spinner} from '@/components/ui/spinner';
import {AutosizeTextarea, Textarea} from '@/components/ui/textarea';
import {createCustomAlgorithmDb, updateCustomAlgorithmDb} from '@/db/algorithms/custom';
import {CustomAlgorithmInput} from '@/types/algorithms';
import {api} from '@/util/api';
import {useInput} from '@/util/hooks/useInput';
import {useToggle} from '@/util/hooks/useToggle';
import React, {useState} from 'react';

// Values can be null because a stored algorithm's colors column is nullable
interface ColorMap {
	[key: string]: string | null;
}

interface Props {
	onComplete?: () => void;
	editingId?: string;
}

type CustomCase = Awaited<ReturnType<typeof trpc.customAlgorithm.get.query>>;

export default function AddCustom(props: Props) {
	const {editingId} = props;
	const {data, error} = api.customAlgorithm.get.useQuery(
		{id: editingId ?? ''},
		{enabled: !!editingId, gcTime: 0, refetchOnWindowFocus: false},
	);

	if (editingId && error) return <ButtonError text={error.message} />;
	if (editingId && !data) return <Loading />;

	return <CaseForm key={editingId} {...props} algorithm={data} />;
}

function CaseForm({editingId, onComplete, algorithm}: Props & {algorithm?: CustomCase}) {
	const fieldId = React.useId();
	const editing = !!editingId;

	const [saving, setSaving] = useState(false);
	const [name, setName] = useInput(algorithm?.name ?? '');
	const [solution, setSolution] = useInput(algorithm?.solution ?? '');
	const [altSolutions, setAltSolutions] = useInput(algorithm?.alt_solutions ?? '');
	const [error, setError] = useState('');
	const [description, setDescription] = useInput(algorithm?.description ?? '');
	const [eventType, setEventType] = useState(algorithm?.event_type ?? '333');
	const [threeD, toggleThreeD] = useToggle(algorithm?.three_d ?? false);
	const [colors, setColors] = useState<ColorMap>(() => ({
		[getColorKey(eventType, threeD)]: algorithm?.colors ?? null,
	}));

	function getColorKey(ct: string, td: boolean) {
		if (td) {
			return `${ct}_3d`;
		}
		return ct;
	}

	function getScrambles() {
		return [solution, ...altSolutions.split('\n')]
			.map(invertAlgorithm)
			.filter((scramble) => scramble !== null)
			.join('\n');
	}

	async function createCustomAlgorithm() {
		if (!name.trim()) {
			setError('Please specify a name for this case');
			return;
		}

		if (!solution.trim()) {
			setError('Please specify a solution for this case');
			return;
		}

		setSaving(true);

		const payload: CustomAlgorithmInput = {
			name: name.trim(),
			solution: solution.trim(),
			description,
			scrambles: getScrambles(),
			three_d: threeD,
			colors: colors[getColorKey(eventType, threeD)],
			alt_solutions: altSolutions,
			event_type: eventType,
		};

		try {
			if (editing) {
				await updateCustomAlgorithmDb(editingId, payload);
			} else {
				await createCustomAlgorithmDb(payload);
			}

			onComplete?.();
		} catch (e) {
			setError(e instanceof Error ? e.message : 'Could not save algorithm');
			setSaving(false);
		}
	}

	function updateColors(col: string) {
		const newColors = {...colors};
		newColors[getColorKey(eventType, threeD)] = col;
		setColors(newColors);
	}

	function selectEventType(ct: string) {
		setEventType(ct);
	}

	function onThreeDChange(checked: boolean) {
		toggleThreeD(checked);
	}

	return (
		<div>
			<DialogHeader title={editing ? 'Edit custom case' : 'Add custom case'} />
			<div>
				<Field className="mb-5">
					<FieldLabel htmlFor={`${fieldId}-1`}>{'Name'}</FieldLabel>
					<Input onChange={setName} value={name} maxLength={250} id={`${fieldId}-1`} />
				</Field>
				<Field className="mb-5">
					<FieldLabel htmlFor={`${fieldId}-2`}>{'Solution'}</FieldLabel>
					<Input onChange={setSolution} value={solution} id={`${fieldId}-2`} />
				</Field>
				<Field className="mb-5">
					<FieldLabel htmlFor={`${fieldId}-3`}>
						{'Description'}{' '}
						<span className="text-text/60 font-normal italic">Optional</span>
					</FieldLabel>
					<AutosizeTextarea
						onChange={setDescription}
						value={description}
						maxLength={300}
						id={`${fieldId}-3`}
						aria-describedby={`${fieldId}-3-description`}
					/>
					<FieldDescription id={`${fieldId}-3-description`}>
						<span className={description?.length >= 300 ? 'text-error' : undefined}>
							{(300 - (description?.length ?? 0)).toLocaleString()}
						</span>
					</FieldDescription>
				</Field>
				<Field className="mb-5">
					<FieldLabel htmlFor={`${fieldId}-4`}>
						{'Alternate solutions'}{' '}
						<span className="text-text/60 font-normal italic">Optional</span>
					</FieldLabel>
					<Textarea
						onChange={setAltSolutions}
						value={altSolutions}
						id={`${fieldId}-4`}
						aria-describedby={`${fieldId}-4-description`}
					/>
					<FieldDescription id={`${fieldId}-4-description`}>
						{'These solutions will be reversed and used for scrambles. One per line'}
					</FieldDescription>
				</Field>
				<HorizontalLine />
				<div className="flex flex-col">
					<HorizontalNav
						onChange={selectEventType}
						tabId={eventType}
						tabs={[
							{id: '333', value: '3x3'},
							{id: '222', value: '2x2'},
							{id: '444', value: '4x4'},
						]}
					/>
					<Checkbox checked={threeD} text="3D" onCheckedChange={onThreeDChange} />
				</div>
				<CubeBuilder
					eventType={eventType}
					initColors={colors[getColorKey(eventType, threeD)]}
					threeD={threeD}
					onUpdate={updateColors}
				/>
				<div className="flex flex-col items-start">
					<Button
						variant="default"
						onClick={createCustomAlgorithm}
						size="lg"
						disabled={saving}
						aria-busy={saving}
					>
						{editing ? 'Save custom case' : 'Create custom case'}
						{saving ? <Spinner aria-hidden="true" /> : null}
					</Button>
					<ButtonError text={error} />
				</div>
			</div>
		</div>
	);
}
