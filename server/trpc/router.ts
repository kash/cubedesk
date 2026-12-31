import {adminRouter} from '@/server/trpc/routers/admin';
import {adminAlgorithmsRouter} from '@/server/trpc/routers/admin_algorithms';
import {algorithmsRouter, legacyTrainerRouter} from '@/server/trpc/routers/algorithms';
import {authRouter} from '@/server/trpc/routers/auth';
import {badgeRouter} from '@/server/trpc/routers/badge';
import {bulkActionsRouter} from '@/server/trpc/routers/bulk_actions';
import {challengeRouter} from '@/server/trpc/routers/challenge';
import {customAlgorithmRouter} from '@/server/trpc/routers/custom_algorithm';
import {customEventTypeRouter} from '@/server/trpc/routers/custom_event_type';
import {dailyScrambleRouter} from '@/server/trpc/routers/daily_scramble';
import {demoSolveRouter} from '@/server/trpc/routers/demo_solve';
import {forgotPasswordRouter} from '@/server/trpc/routers/forgot_password';
import {friendshipRouter} from '@/server/trpc/routers/friendship';
import {gameRouter} from '@/server/trpc/routers/game';
import {importsRouter} from '@/server/trpc/routers/imports';
import {integrationRouter} from '@/server/trpc/routers/integration';
import {leaderboardsRouter} from '@/server/trpc/routers/leaderboards';
import {matchRouter} from '@/server/trpc/routers/match';
import {moderationAccessRouter} from '@/server/trpc/routers/moderation_access';
import {notificationRouter} from '@/server/trpc/routers/notification';
import {notificationPrefRouter} from '@/server/trpc/routers/notification_pref';
import {profileRouter} from '@/server/trpc/routers/profile';
import {recapRouter} from '@/server/trpc/routers/recap';
import {reportRouter} from '@/server/trpc/routers/report';
import {sessionRouter} from '@/server/trpc/routers/session';
import {settingRouter} from '@/server/trpc/routers/setting';
import {smartDeviceRouter} from '@/server/trpc/routers/smart_device';
import {solveRouter} from '@/server/trpc/routers/solve';
import {statsRouter} from '@/server/trpc/routers/stats';
import {syncRouter} from '@/server/trpc/routers/sync';
import {timerBackgroundRouter} from '@/server/trpc/routers/timer_background';
import {userRouter} from '@/server/trpc/routers/user';
import {router} from '@/server/trpc/trpc';

export const appRouter = router({
	imports: importsRouter,
	adminTrainer: adminAlgorithmsRouter,
	adminAlgorithms: adminAlgorithmsRouter,
	auth: authRouter,
	session: sessionRouter,
	setting: settingRouter,
	solve: solveRouter,
	stats: statsRouter,
	sync: syncRouter,
	dailyScramble: dailyScrambleRouter,
	demoSolve: demoSolveRouter,
	user: userRouter,
	notificationPref: notificationPrefRouter,
	customTrainer: customAlgorithmRouter,
	customAlgorithm: customAlgorithmRouter,
	algorithms: algorithmsRouter,
	trainer: legacyTrainerRouter,
	friendship: friendshipRouter,
	leaderboards: leaderboardsRouter,
	customEventType: customEventTypeRouter,
	bulkActions: bulkActionsRouter,
	game: gameRouter,
	integration: integrationRouter,
	challenge: challengeRouter,
	match: matchRouter,
	admin: adminRouter,
	moderationAccess: moderationAccessRouter,
	report: reportRouter,
	notification: notificationRouter,
	forgotPassword: forgotPasswordRouter,
	profile: profileRouter,
	smartDevice: smartDeviceRouter,
	timerBackground: timerBackgroundRouter,
	badge: badgeRouter,
	recap: recapRouter,
});

export type AppRouter = typeof appRouter;
