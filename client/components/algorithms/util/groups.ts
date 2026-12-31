import type {AlgorithmWithProgress} from '@/db/algorithms/init';
import {getAlgorithmGroupAnchor} from '@/shared/algorithms/sets';

const UNGROUPED_NAME = 'Other';

export interface AlgorithmSubgroup {
	name: string;
	algos: AlgorithmWithProgress[];
}

export interface AlgorithmGroup {
	name: string;
	anchor: string;
	algos: AlgorithmWithProgress[];
	subgroups: AlgorithmSubgroup[];
}

function bucket<T extends {name: string; algos: AlgorithmWithProgress[]}>(
	algos: AlgorithmWithProgress[],
	getName: (algo: AlgorithmWithProgress) => string | null | undefined,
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

export function groupAlgorithms(algos: AlgorithmWithProgress[]): AlgorithmGroup[] {
	const groups = bucket<AlgorithmGroup>(
		algos,
		(algo) => algo.group_name,
		(name) => ({name, anchor: '', algos: [], subgroups: []}),
	);

	return groups.map((group) => {
		const subgroups = bucket<AlgorithmSubgroup>(
			group.algos,
			(algo) => algo.subgroup_name,
			(name) => ({name, algos: []}),
		);
		return {
			...group,
			anchor: getAlgorithmGroupAnchor(group.name),
			subgroups: subgroups.length > 1 || subgroups[0]?.name ? subgroups : [],
		};
	});
}

export function filterAlgorithmGroups(
	groups: AlgorithmGroup[],
	matches: (algo: AlgorithmWithProgress) => boolean,
): AlgorithmGroup[] {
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

export function countLearningStates(algos: AlgorithmWithProgress[]) {
	let learned = 0;
	let notLearned = 0;
	for (const algo of algos) {
		if (algo.learning_state === 'learned') learned += 1;
		else if (algo.learning_state === 'not_learned') notLearned += 1;
	}
	return {learned, notLearned, total: algos.length};
}

export function matchesAlgorithmSearch(algo: AlgorithmWithProgress, search: string) {
	const terms = search.toLowerCase().split(/\s+/).filter(Boolean);
	if (!terms.length) return true;
	const words = [algo.overrides?.name, algo.name, algo.group_name, algo.subgroup_name]
		.filter(Boolean)
		.join(' ')
		.toLowerCase()
		.split(/\s+/);
	return terms.every((term) => words.some((word) => word.startsWith(term)));
}
