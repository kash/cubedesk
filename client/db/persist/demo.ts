import {CubedeskDb, getDemoDatabase} from '@/db/persist/database';
import {Solve} from '@/types/solve';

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

async function runDemoWrite(label: string, write: (db: CubedeskDb) => Promise<unknown>) {
	const db = getDemoDatabase();
	if (!db) {
		return;
	}

	try {
		await write(db);
	} catch (error) {
		console.error(`Demo solve write failed (${label})`, error);
	}
}
