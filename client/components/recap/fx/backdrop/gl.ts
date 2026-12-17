import {BackdropScene, FrameState} from './types';

export const FULLSCREEN_VERTEX = `#version 300 es
layout(location = 0) in vec2 aPos;
void main() {
	gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

function compile(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
	const shader = gl.createShader(type);
	if (!shader) {
		throw new Error('shader allocation failed');
	}
	gl.shaderSource(shader, source);
	gl.compileShader(shader);
	if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
		const log = gl.getShaderInfoLog(shader) ?? '';
		gl.deleteShader(shader);
		throw new Error(`shader compile failed: ${log}`);
	}
	return shader;
}

export function createProgram(
	gl: WebGL2RenderingContext,
	vertex: string,
	fragment: string,
): WebGLProgram {
	const program = gl.createProgram();
	if (!program) {
		throw new Error('program allocation failed');
	}
	const vs = compile(gl, gl.VERTEX_SHADER, vertex);
	const fs = compile(gl, gl.FRAGMENT_SHADER, fragment);
	gl.attachShader(program, vs);
	gl.attachShader(program, fs);
	gl.linkProgram(program);
	gl.deleteShader(vs);
	gl.deleteShader(fs);
	if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
		const log = gl.getProgramInfoLog(program) ?? '';
		gl.deleteProgram(program);
		throw new Error(`program link failed: ${log}`);
	}
	return program;
}

export interface FrameUniforms {
	apply(state: FrameState): void;
}

export function bindFrameUniforms(
	gl: WebGL2RenderingContext,
	program: WebGLProgram,
): FrameUniforms {
	const loc = (name: string) => gl.getUniformLocation(program, name);
	const uRes = loc('uRes');
	const uTime = loc('uTime');
	const uTravel = loc('uTravel');
	const uA = loc('uA');
	const uB = loc('uB');
	const uFromA = loc('uFromA');
	const uFromB = loc('uFromB');
	const uToA = loc('uToA');
	const uToB = loc('uToB');
	const uMix = loc('uMix');
	const uPulse = loc('uPulse');
	const uPulseAge = loc('uPulseAge');
	const uTurns = loc('uTurns');
	const uDir = loc('uDir');
	const uPointer = loc('uPointer');
	return {
		apply(state: FrameState) {
			gl.uniform2f(uRes, state.width, state.height);
			gl.uniform1f(uTime, state.time);
			gl.uniform1f(uTravel, state.travel);
			gl.uniform3fv(uA, state.a);
			gl.uniform3fv(uB, state.b);
			gl.uniform3fv(uFromA, state.fromA);
			gl.uniform3fv(uFromB, state.fromB);
			gl.uniform3fv(uToA, state.toA);
			gl.uniform3fv(uToB, state.toB);
			gl.uniform1f(uMix, state.mix);
			gl.uniform1f(uPulse, state.pulse);
			gl.uniform1f(uPulseAge, state.pulseAge);
			gl.uniform1f(uTurns, state.turns);
			gl.uniform1f(uDir, state.dir);
			gl.uniform2f(uPointer, state.pointerX, state.pointerY);
		},
	};
}

export interface FullscreenQuad {
	draw(program: WebGLProgram): void;
	dispose(): void;
}

export function createFullscreenQuad(gl: WebGL2RenderingContext): FullscreenQuad {
	const vao = gl.createVertexArray();
	const buffer = gl.createBuffer();
	gl.bindVertexArray(vao);
	gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
	gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
	gl.enableVertexAttribArray(0);
	gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
	gl.bindVertexArray(null);
	return {
		draw(program: WebGLProgram) {
			gl.useProgram(program);
			gl.bindVertexArray(vao);
			gl.drawArrays(gl.TRIANGLES, 0, 3);
			gl.bindVertexArray(null);
		},
		dispose() {
			gl.deleteBuffer(buffer);
			gl.deleteVertexArray(vao);
		},
	};
}

export function createShaderScene(gl: WebGL2RenderingContext, fragment: string): BackdropScene {
	const program = createProgram(gl, FULLSCREEN_VERTEX, fragment);
	const uniforms = bindFrameUniforms(gl, program);
	const quad = createFullscreenQuad(gl);
	return {
		draw(state: FrameState) {
			gl.disable(gl.BLEND);
			gl.useProgram(program);
			uniforms.apply(state);
			quad.draw(program);
		},
		dispose() {
			quad.dispose();
			gl.deleteProgram(program);
		},
	};
}
