import {streamSettingsKey} from '@/db/settings/local';
import {useMe} from '@/util/hooks/useMe';
import {toastError} from '@/util/toast';
import {useSyncExternalStore} from 'react';

export interface StreamSettings {
	publisher: string;
	color: string;
	shadow: boolean;
	inspection: boolean;
	keepResult: boolean;
	showAo5: boolean;
	showAo12: boolean;
}

const defaultStreamSettings: StreamSettings = {
	publisher: '',
	color: '#ffffff',
	shadow: true,
	inspection: true,
	keepResult: true,
	showAo5: true,
	showAo12: true,
};

function subscribe(notify: () => void) {
	window.addEventListener('storage', notify);
	window.addEventListener('overlaySettingsChanged', notify);
	return () => {
		window.removeEventListener('storage', notify);
		window.removeEventListener('overlaySettingsChanged', notify);
	};
}

export function useStreamSettings() {
	const me = useMe();
	const key = streamSettingsKey(me?.id);
	const raw = useSyncExternalStore(
		subscribe,
		() => {
			try {
				return me ? localStorage.getItem(key) : null;
			} catch {
				return null;
			}
		},
		() => null,
	);
	let settings = defaultStreamSettings;
	if (raw) {
		try {
			settings = {...defaultStreamSettings, ...JSON.parse(raw)};
		} catch {
			settings = defaultStreamSettings;
		}
	}

	function update(changes: Partial<StreamSettings>) {
		try {
			localStorage.setItem(key, JSON.stringify({...settings, ...changes}));
			window.dispatchEvent(new Event('overlaySettingsChanged'));
		} catch {
			toastError('Could not save stream settings in this browser.');
		}
	}

	return {settings, update};
}

export async function getOverlayUrl(publisher: string) {
	const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(publisher));
	const viewer = Array.from(new Uint8Array(hash), (byte) =>
		byte.toString(16).padStart(2, '0'),
	).join('');
	return location.origin + '/overlay#' + viewer;
}
