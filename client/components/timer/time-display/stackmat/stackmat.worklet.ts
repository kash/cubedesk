import {StackMatDecoder} from './decoder';

declare const sampleRate: number;
declare abstract class AudioWorkletProcessor {
	readonly port: MessagePort;
	abstract process(inputs: Float32Array[][]): boolean;
}
declare function registerProcessor(name: string, processor: new () => AudioWorkletProcessor): void;

class StackMatProcessor extends AudioWorkletProcessor {
	private readonly decoder = new StackMatDecoder(sampleRate, (frame) =>
		this.port.postMessage(frame),
	);

	process(inputs: Float32Array[][]) {
		const channel = inputs[0]?.[0];
		if (channel) this.decoder.process(channel);
		return true;
	}
}

registerProcessor('stackmat', StackMatProcessor);
