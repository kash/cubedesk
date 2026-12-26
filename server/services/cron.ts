import {matchPlayersInLobby} from '@/server/match/pair/pair_logic';
import {refreshAdminMetrics} from '@/server/services/admin_metrics';
import {logger} from '@/server/services/logger';
import {runRetention} from '@/server/services/retention';
import {initSiteMapGeneration} from '@/server/services/sitemap';
import {processUploadCleanup} from '@/server/services/upload_cleanup';

const SECOND = 1000;
const HOUR = 60 * 60 * SECOND;

function scheduleEvery(intervalMs: number, task: () => void) {
	const runAtNextBoundary = () => {
		setTimeout(
			() => {
				task();
				runAtNextBoundary();
			},
			intervalMs - (Date.now() % intervalMs),
		);
	};
	runAtNextBoundary();
}

export function initCronJobs() {
	void processUploadCleanup();
	scheduleEvery(60 * SECOND, processUploadCleanup);
	void runRetention();
	scheduleEvery(24 * HOUR, runRetention);
	void refreshAdminMetrics();
	scheduleEvery(6 * HOUR, () => {
		void refreshAdminMetrics();
	});
	initMatchPairingCronJob();
	initSiteMapGenerationCronJob();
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

function initSiteMapGenerationCronJob() {
	scheduleEvery(2 * HOUR, async () => {
		try {
			logger.info('Requesting sitemap to be updated');
			await initSiteMapGeneration();
		} catch (e) {
			logger.error('Sitemap generation cron job failed', {
				error: e,
			});
		}
	});
	logger.debug('Initiated dev cron job for generating sitemap.');
}
