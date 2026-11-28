import type {BrowserOptions, ErrorEvent} from '@sentry/browser';

type SentryModule = typeof import('@sentry/browser');

let sentry: Promise<SentryModule | null> | null = null;

export function initSentry(options: Omit<BrowserOptions, 'integrations'>) {
	sentry = import('@sentry/browser').then(
		(module) => {
			module.init({...options, integrations: [module.browserTracingIntegration()]});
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
