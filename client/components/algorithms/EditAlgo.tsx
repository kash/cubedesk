import AlgorithmSolutions from '@/components/algorithms/AlgorithmSolutions';
import AlgoVisual from '@/components/algorithms/AlgoVisual';
import Cube3D from '@/components/algorithms/Cube3D';
import Radio from '@/components/common/Radio';
import {Button} from '@/components/ui/button';
import {DialogHeader} from '@/components/ui/dialog';
import {Field, FieldLabel} from '@/components/ui/field';
import {Input} from '@/components/ui/input';
import {Spinner} from '@/components/ui/spinner';
import {AutosizeTextarea} from '@/components/ui/textarea';
import {AlgorithmWithProgress} from '@/db/algorithms/init';
import {updateAlgorithmOverrides} from '@/db/algorithms/operations';
import {getF2LDiagram} from '@/shared/algorithms/f2l';
import {AlgorithmOverrideInput} from '@/types/algorithms';
import {useInput} from '@/util/hooks/useInput';
import {toastError, toastSuccess} from '@/util/toast';
import React, {useState} from 'react';

interface Props {
	onComplete?: () => void;
	algoExt: AlgorithmWithProgress;
}

export default function EditAlgo(props: Props) {
	const fieldId = React.useId();

	const {onComplete, algoExt} = props;
	const faces = getF2LDiagram(algoExt);

	const [hasOverrides, setHasOverrides] = useState(
		['name', 'rotate', 'scrambles'].some((key) => algoExt?.overrides?.[key] != null),
	);
	const [saving, setSaving] = useState(false);
	const [resetting, setResetting] = useState(false);

	const overrides = algoExt?.overrides;
	const [name, setName] = useInput(overrides?.name || algoExt.name || '');
	const [rotate, setRotate] = useInput(String(overrides?.rotate ?? algoExt.rotate ?? 0));
	const [scrambles, setScrambles] = useInput(overrides?.scrambles || algoExt.scrambles || '');

	function getOverrides(): AlgorithmOverrideInput {
		const newName = name.trim();
		const newRotate = parseInt(rotate) || 0;
		const newScrambles = scrambles.trim();
		return {
			name: newName && newName !== algoExt.name ? newName : null,
			rotate: newRotate !== (algoExt.rotate ?? 0) ? newRotate : null,
			scrambles:
				newScrambles && newScrambles !== (algoExt.scrambles ?? '').trim()
					? newScrambles
					: null,
		};
	}

	async function saveAlgo() {
		setSaving(true);
		try {
			await updateAlgorithmOverrides(algoExt, getOverrides());
			toastSuccess('Updated algorithm');
			onComplete?.();
		} catch (e) {
			toastError(e);
			setSaving(false);
		}
	}

	async function resetToDefaults() {
		setResetting(true);
		try {
			await updateAlgorithmOverrides(algoExt, {name: null, rotate: null, scrambles: null});
			toastSuccess('Successfully reset algorithm values to default');
			setHasOverrides(false);
			setName(algoExt.name);
			setRotate(String(algoExt.rotate || 0));
			setScrambles(algoExt.scrambles);
		} catch (e) {
			toastError(e);
		} finally {
			setResetting(false);
		}
	}

	return (
		<div>
			<DialogHeader
				title="Edit algorithm"
				description="Below, you can override any of the default values for this algorithm. Removing the value will reset it to its default value."
			/>
			<div className="flex w-full items-center justify-center px-0 pt-2.5 pb-5">
				{faces ? (
					<Cube3D faces={faces} size={90} />
				) : (
					<AlgoVisual
						rotate={parseInt(rotate)}
						colors={algoExt.colors ?? undefined}
						eventType={algoExt.event_type}
					/>
				)}
			</div>
			<Field className="mb-6">
				<FieldLabel htmlFor={`${fieldId}-1`}>{'Name'}</FieldLabel>
				<Input
					value={name}
					placeholder={algoExt.name ?? undefined}
					onChange={setName}
					id={`${fieldId}-1`}
				/>
			</Field>
			<div className="mb-6">
				<h4 className="mb-2.5 text-sm font-medium">{'Solutions'}</h4>
				<AlgorithmSolutions algoExt={algoExt} />
			</div>
			<Field className="mb-6">
				<FieldLabel htmlFor={`${fieldId}-3`}>
					{'Scrambles'} <span className="text-text/60 font-normal italic">Optional</span>
				</FieldLabel>
				<AutosizeTextarea
					value={scrambles}
					placeholder={algoExt.scrambles ?? undefined}
					onChange={setScrambles}
					id={`${fieldId}-3`}
				/>
			</Field>
			{!faces && (
				<Radio
					legend="Rotation"
					onValueChange={setRotate}
					value={rotate}
					name="rotate"
					options={[
						{label: '0°', value: 0, id: '0'},
						{label: '90°', value: 90, id: '90'},
						{label: '180°', value: 180, id: '180'},
						{label: '270°', value: 270, id: '270'},
					]}
				/>
			)}
			<div className="mt-[30px] flex flex-row items-center justify-between gap-[7px]">
				<Button variant="secondary" onClick={saveAlgo} disabled={saving} aria-busy={saving}>
					{'Save'}
					{saving ? <Spinner aria-hidden="true" /> : null}
				</Button>
				{!hasOverrides ? null : (
					<Button
						variant="destructive"
						onClick={resetToDefaults}
						size="sm"
						disabled={resetting}
						aria-busy={resetting}
					>
						{'Reset to Defaults'}
						{resetting ? <Spinner aria-hidden="true" /> : null}
					</Button>
				)}
			</div>
		</div>
	);
}
