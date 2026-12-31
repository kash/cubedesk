import type {TrainerAlgorithmExtended} from '@/db/trainer/init';
import {getTrainerGroupAnchor} from '@/shared/trainer/sets';

const UNGROUPED_NAME = 'Other';

export interface TrainerSubgroup {
	name: string;
	algos: TrainerAlgorithmExtended[];
}

export interface TrainerGroup {
	name: string;
	anchor: string;
	algos: TrainerAlgorithmExtended[];
	subgroups: TrainerSubgroup[];
}

function bucket<T extends {name: string; algos: TrainerAlgorithmExtended[]}>(
	algos: TrainerAlgorithmExtended[],
	getName: (algo: TrainerAlgorithmExtended) => string | null | undefined,
	create: (name: string) => T,
) {
	const buckets = new Map<string, T>();
	for (const algo of algos) {
		const name = getName(algo)?.trim() ?? '';
		let entry = buckets.get(name);
		if (!entry) {
			entry = create(name);
			buckets.set(name, entry);
		}
		entry.algos.push(algo);
	}

	const unnamed = buckets.get('');
	if (!unnamed || buckets.size === 1) return Array.from(buckets.values());

	buckets.delete('');
	return [...buckets.values(), {...unnamed, name: UNGROUPED_NAME}];
}

export function groupTrainerAlgorithms(algos: TrainerAlgorithmExtended[]): TrainerGroup[] {
	const groups = bucket<TrainerGroup>(
		algos,
		(algo) => algo.group_name,
		(name) => ({name, anchor: '', algos: [], subgroups: []}),
	);

	return groups.map((group) => {
		const subgroups = bucket<TrainerSubgroup>(
			group.algos,
			(algo) => algo.subgroup_name,
			(name) => ({name, algos: []}),
		);
		return {
			...group,
			anchor: getTrainerGroupAnchor(group.name),
			subgroups: subgroups.length > 1 || subgroups[0]?.name ? subgroups : [],
		};
	});
}

export function filterTrainerGroups(
	groups: TrainerGroup[],
	matches: (algo: TrainerAlgorithmExtended) => boolean,
): TrainerGroup[] {
	return groups
		.map((group) => ({
			...group,
			algos: group.algos.filter(matches),
			subgroups: group.subgroups
				.map((subgroup) => ({...subgroup, algos: subgroup.algos.filter(matches)}))
				.filter((subgroup) => subgroup.algos.length),
		}))
		.filter((group) => group.algos.length);
}

export function countLearningStates(algos: TrainerAlgorithmExtended[]) {
	let learned = 0;
	let learning = 0;
	for (const algo of algos) {
		if (algo.learning_state === 'learned') learned += 1;
		else if (algo.learning_state === 'learning') learning += 1;
	}
	return {learned, learning, total: algos.length};
}

export function matchesTrainerSearch(algo: TrainerAlgorithmExtended, search: string) {
	const terms = search.toLowerCase().split(/\s+/).filter(Boolean);
	if (!terms.length) return true;
	const words = [algo.overrides?.name, algo.name, algo.group_name, algo.subgroup_name]
		.filter(Boolean)
		.join(' ')
		.toLowerCase()
		.split(/\s+/);
	return terms.every((term) => words.some((word) => word.startsWith(term)));
}
