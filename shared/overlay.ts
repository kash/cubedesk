import {z} from 'zod';

const average = z.number().min(-1).nullish();

export const overlayState = z.object({
	startedAt: z.number().int().positive().nullable(),
	display: z
		.string()
		.max(32)
		.regex(/^[0-9:.+ DNF]*$/),
	ao5: average,
	ao12: average,
	decimals: z.number().int().min(0).max(3),
	font: z
		.string()
		.max(64)
		.regex(/^[a-zA-Z0-9 -]+$/),
	color: z.string().regex(/^#[0-9a-f]{6}$/i),
	shadow: z.boolean(),
});

export type OverlayState = z.infer<typeof overlayState>;

export interface OverlayClientEvents {
	publishTimer: (state: OverlayState) => void;
}

export interface OverlayServerEvents {
	requestTimer: () => void;
	timerState: (source: string, state: OverlayState | null) => void;
}
