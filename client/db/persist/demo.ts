import type {DemoAlgorithmSettings} from '@/db/algorithms/init';
import {CubedeskDb, getDemoDatabase} from '@/db/persist/database';
import {Solve} from '@/types/solve';
import {toastError} from '@/util/toast';

export async function loadDemoSolves(): Promise<Solve[]> {
	const db = getDemoDatabase();
	if (!db) {
		return [];
	}

	try {
		return await db.demoSolves.toArray();
	} catch (error) {
		console.error('Could not load demo solves', error);
		return [];
	}
}

export function saveDemoSolve(solve: Solve) {
	void runDemoWrite('save', (db) => db.demoSolves.put(solve));
}

export function deleteDemoSolve(id: string) {
	void runDemoWrite('delete', (db) => db.demoSolves.delete(id));
}

export function clearDemoSolves(): Promise<void> {
	return runDemoWrite('clear', (db) => db.demoSolves.clear());
}

export async function loadDemoAlgorithmSettings(): Promise<DemoAlgorithmSettings[]> {
	try {
		return (await getDemoDatabase()?.demoTrainerSettings.toArray()) ?? [];
	} catch (error) {
		console.error('Could not load demo algorithm settings', error);
		return [];
	}
}

export function saveDemoAlgorithmSettings(settings: DemoAlgorithmSettings) {
	const {id, overrides, favorite, learning_state, user_solutions} = settings;
	void runDemoWrite('save algorithm settings', (db) =>
		db.demoTrainerSettings.put({id, overrides, favorite, learning_state, user_solutions}),
	);
}

async function runDemoWrite(label: string, write: (db: CubedeskDb) => Promise<unknown>) {
	const db = getDemoDatabase();
	try {
		if (!db) throw new Error('IndexedDB unavailable');
		await write(db);
	} catch (error) {
		console.error(`Demo write failed (${label})`, error);
		toastError('Could not save this change on your device. Check your browser storage.');
	}
}
