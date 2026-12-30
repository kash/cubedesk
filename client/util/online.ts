import {onlineManager} from '@tanstack/react-query';

const CHECK_TIMEOUT_MS = 2000;
const RETRY_MS = 10000;

let probe: Promise<void> | undefined;
let retry: ReturnType<typeof setTimeout> | undefined;

export function isOnline() {
	return onlineManager.isOnline();
}

export function onReconnect(callback: () => void) {
	return onlineManager.subscribe((online) => {
		if (online) callback();
	});
}

async function probeServer() {
	const controller = new AbortController();
	const timeout = setTimeout(() => controller.abort(), CHECK_TIMEOUT_MS);
	try {
		const response = await fetch('/health', {
			cache: 'no-store',
			redirect: 'error',
			signal: controller.signal,
		});
		return response.ok && (await response.text()) === 'OK';
	} catch {
		return false;
	} finally {
		clearTimeout(timeout);
	}
}

export function checkConnection() {
	if (!navigator.onLine || probe) return probe;
	clearTimeout(retry);
	const attempt = probeServer().then((reachable) => {
		if (probe !== attempt) return;
		probe = undefined;
		onlineManager.setOnline(reachable && navigator.onLine);
		if (!reachable && navigator.onLine && !document.hidden) {
			retry = setTimeout(checkConnection, RETRY_MS);
		}
	});
	probe = attempt;
	return probe;
}

export function initOnlineStatus(hasServerState: boolean) {
	onlineManager.setOnline(hasServerState && navigator.onLine);
	onlineManager.setEventListener((setOnline) => {
		function offline() {
			probe = undefined;
			clearTimeout(retry);
			setOnline(false);
		}
		function reconnect() {
			if (!isOnline() && !document.hidden) void checkConnection();
		}
		window.addEventListener('offline', offline);
		window.addEventListener('online', checkConnection);
		document.addEventListener('visibilitychange', reconnect);
		reconnect();

		return () => {
			probe = undefined;
			clearTimeout(retry);
			window.removeEventListener('offline', offline);
			window.removeEventListener('online', checkConnection);
			document.removeEventListener('visibilitychange', reconnect);
		};
	});
}
