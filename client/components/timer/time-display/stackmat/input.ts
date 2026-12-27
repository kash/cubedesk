import type {StackMatFrame} from './decoder';

export class StackMatInput {
	context?: AudioContext;
	private stream?: MediaStream;
	private processor?: AudioWorkletNode;

	get track() {
		return this.stream?.getAudioTracks()[0];
	}

	async connect(deviceId: string, onFrame: (frame: StackMatFrame) => void) {
		this.context = new AudioContext();
		this.stream = await navigator.mediaDevices.getUserMedia({
			audio: {
				deviceId: {exact: deviceId},
				echoCancellation: false,
				noiseSuppression: false,
				autoGainControl: false,
			},
		});

		if (!this.context) {
			this.stop();
			return;
		}

		const {default: url} = await import('./stackmat.worklet?worker&url');
		await this.context?.audioWorklet.addModule(url);
		if (!this.context) return;

		this.processor = new AudioWorkletNode(this.context, 'stackmat', {numberOfOutputs: 0});
		this.processor.port.onmessage = ({data}: MessageEvent<StackMatFrame>) => onFrame(data);
		this.context.createMediaStreamSource(this.stream).connect(this.processor);
	}

	stop() {
		this.processor?.port.close();
		this.processor?.disconnect();
		this.stream?.getTracks().forEach((track) => track.stop());
		void this.context?.close();
		this.context = undefined;
	}
}
