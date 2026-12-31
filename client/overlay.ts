import type {OverlayClientEvents, OverlayServerEvents, OverlayState} from '@/shared/overlay';
import {loadTimerFont, TIMER_FONT_FAMILIES} from '@/util/fonts/timer_font';
import {getTimeString} from '@/util/time';
import {io, Socket} from 'socket.io-client';

const main = document.querySelector('main')!;
const output = document.querySelector('output')!;
const ao5 = document.getElementById('ao5')!;
const ao12 = document.getElementById('ao12')!;
const viewer = location.hash.slice(1);
let activeSource: string | null = null;
let frame = 0;

function display(text: string) {
	if (output.textContent === text) return;
	if (text && output.textContent?.length !== text.length) {
		output.style.fontSize = `min(${Math.min(19, 118 / text.length)}vw, 68vh)`;
	}
	output.textContent = text;
}

function render(state: OverlayState | null) {
	cancelAnimationFrame(frame);
	if (!state) {
		display('');
		ao5.textContent = '';
		ao12.textContent = '';
		return;
	}

	const {startedAt, decimals, font, color, shadow} = state;
	if (TIMER_FONT_FAMILIES.includes(font)) {
		loadTimerFont(font);
		main.style.fontFamily = font + ', monospace';
	}
	main.style.color = color;
	main.classList.toggle('shadow', shadow);
	ao5.textContent = state.ao5 === undefined ? '' : 'ao5 ' + getTimeString(state.ao5, decimals);
	ao12.textContent =
		state.ao12 === undefined ? '' : 'ao12 ' + getTimeString(state.ao12, decimals);
	if (startedAt === null) {
		display(state.display);
		return;
	}

	const tick = () => {
		display(getTimeString(Math.max(0, Date.now() - startedAt) / 1000, decimals));
		frame = requestAnimationFrame(tick);
	};
	tick();
}

if (/^[a-f0-9]{64}$/.test(viewer)) {
	const socket: Socket<OverlayServerEvents, OverlayClientEvents> = io('/overlay', {
		auth: {viewer},
	});
	socket.on('timerState', (source, state) => {
		if (!state && source !== activeSource) return;
		activeSource = state ? source : null;
		render(state);
	});
	socket.on('disconnect', () => render(null));
}
