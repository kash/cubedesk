import {toastError} from '@/util/toast';
import {useSyncExternalStore} from 'react';

type FullscreenDocument = Document & {
	webkitFullscreenEnabled?: boolean;
	webkitFullscreenElement?: Element | null;
	webkitExitFullscreen?: () => void | Promise<void>;
	documentElement: HTMLElement & {webkitRequestFullscreen?: () => void | Promise<void>};
};

function subscribe(onChange: () => void) {
	const event = document.fullscreenEnabled ? 'fullscreenchange' : 'webkitfullscreenchange';
	document.addEventListener(event, onChange);
	return () => document.removeEventListener(event, onChange);
}

function getState() {
	const doc: FullscreenDocument = document;
	if (!(doc.fullscreenEnabled ?? doc.webkitFullscreenEnabled)) return null;
	return Boolean(doc.fullscreenElement ?? doc.webkitFullscreenElement);
}

async function toggle() {
	const doc: FullscreenDocument = document;
	try {
		if (doc.fullscreenEnabled) {
			if (doc.fullscreenElement) await doc.exitFullscreen();
			else await doc.documentElement.requestFullscreen();
		} else if (doc.webkitFullscreenEnabled) {
			if (doc.webkitFullscreenElement) await doc.webkitExitFullscreen?.();
			else await doc.documentElement.webkitRequestFullscreen?.();
		}
	} catch {
		toastError('Could not toggle full screen.');
	}
}

export function useFullscreen() {
	const active = useSyncExternalStore(subscribe, getState, () => null);
	return {active: active === true, enabled: active !== null, toggle};
}
