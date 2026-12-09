import type {BrowserOptions, ErrorEvent} from '@sentry/browser';

type SentryModule = typeof import('./sentry_sdk');

let sentry: Promise<SentryModule | null> | null = null;

export function initSentry(options: Omit<BrowserOptions, 'integrations'>) {
	sentry = import('./sentry_sdk').then(
		(module) => {
			module.init({
				...options,
				integrations: [
					module.browserTracingIntegration({
						ignoreResourceSpans: [
							'resource.script',
							'resource.css',
							'resource.img',
							'resource.link',
							'resource.other',
						],
					}),
				],
			});
			return module;
		},
		(error) => {
			console.error('Could not load Sentry', error);
			return null;
		},
	);
}

export function hasFrameFromBundle(event: ErrorEvent, bundleUrl: string): boolean {
	return (event.exception?.values ?? []).some((exception) =>
		(exception.stacktrace?.frames ?? []).some((frame) => frame.filename?.startsWith(bundleUrl)),
	);
}

export function captureException(...args: Parameters<SentryModule['captureException']>) {
	sentry?.then((module) => module?.captureException(...args));
}
