export function whenIdle(callback: () => void, timeout = 2000) {
	if ('requestIdleCallback' in window) {
		window.requestIdleCallback(callback, {timeout});
	} else {
		setTimeout(callback, 200);
	}
}
