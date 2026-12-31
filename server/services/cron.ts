import {matchPlayersInLobby} from '@/server/match/pair/pair_logic';
import {refreshAdminMetrics} from '@/server/services/admin_metrics';
import {logger} from '@/server/services/logger';
import {runRetention} from '@/server/services/retention';
import {refreshPendingSiteMap} from '@/server/services/sitemap';
import {processUploadCleanup} from '@/server/services/upload_cleanup';

const SECOND = 1000;
const HOUR = 60 * 60 * SECOND;

function scheduleEvery(intervalMs: number, task: () => void, offsetMs = 0) {
	const runAtNextBoundary = () => {
		setTimeout(
			() => {
				task();
				runAtNextBoundary();
			},
			intervalMs - ((Date.now() - offsetMs) % intervalMs),
		);
	};
	runAtNextBoundary();
}

export function initCronJobs() {
	void processUploadCleanup();
	scheduleEvery(60 * SECOND, processUploadCleanup);
	scheduleEvery(HOUR, runRetention, 15 * 60 * SECOND);
	void refreshAdminMetrics();
	scheduleEvery(6 * HOUR, () => {
		void refreshAdminMetrics();
	});
	initMatchPairingCronJob();
	scheduleEvery(5 * 60 * SECOND, refreshPendingSiteMap);
}

function initMatchPairingCronJob() {
	scheduleEvery(3 * SECOND, async () => {
		try {
			await matchPlayersInLobby();
		} catch (e) {
			logger.error('Match pairing cron job failed', {
				error: e,
			});
		}
	});

	logger.debug('Initiated dev cron job for match pairing.');
}
