import {bindFrameUniforms, createFullscreenQuad, createProgram, FULLSCREEN_VERTEX} from '../gl';
import {HEADER} from '../shaderlib';
import {FrameState, SceneFactory} from '../types';

const COUNT = 72;
const STRIDE = 10;
const DEPTH_NEAR = 3.0;
const DEPTH_RANGE = 22;
const FOCUS = 10;
const FOCAL = 1.7;

const ATMOSPHERE = `${HEADER}
void main() {
	vec2 uv = gl_FragCoord.xy / uRes;
	vec2 sp = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
	float landscape = smoothstep(0.85, 1.15, uRes.x / uRes.y);
	vec2 c = sp - mix(vec2(0.1, -0.25), vec2(0.32, 0.05), landscape);
	float r = length(c);
	vec3 col = mix(uB, uA, smoothstep(-0.5, 0.5, sp.y + 0.3 * sp.x)) * 0.0012;
	col += uA * exp(-r * 3.8) * (0.04 + 0.12 * uPulse);
	col += uA * exp(-r * 9.0) * 0.03;
	col += uB * exp(-length(c + vec2(0.85, 0.5)) * 2.4) * 0.03;
	float haze = fbm(sp * 1.6 + vec2(uTime * 0.02, -uTime * 0.015));
	col *= 0.55 + 0.9 * haze;
	vec2 lp = sp - mix(vec2(0.5, 0.9), vec2(1.0, 0.75), landscape);
	float ang = atan(lp.y, lp.x);
	float shaft = pow(fbm(vec2(ang * 8.0 + uTime * 0.03, uTime * 0.04)), 2.6) * 2.2;
	col += mix(uA, uB, 0.35) * shaft * 0.06 * exp(-length(lp) * 0.9);
	for (int i = 0; i < 2; i++) {
		float fi = float(i);
		vec2 g = sp * mix(5.0, 9.0, fi) + vec2(fi * 4.7, uTime * (0.03 + 0.02 * fi)) + uPointer * (0.1 + 0.1 * fi);
		vec2 id = floor(g);
		vec2 o = hash22(id + fi * 31.0);
		vec2 d = fract(g) - 0.5 - (o - 0.5) * 0.7;
		float size = mix(0.02, 0.07, o.x * o.y);
		float dot = smoothstep(size, size * 0.2, length(d)) * step(0.55, hash21(id + 3.0));
		float tw = 0.5 + 0.5 * sin(uTime * (0.5 + o.x) + o.y * 6.28);
		col += mix(uA, uB, o.y) * dot * tw * 0.02;
	}
	float front = uPulseAge * 1.5;
	float ring = exp(-pow((r - front) * 6.0, 2.0)) * uPulse;
	col += mix(uA, uB, 0.5) * ring * 0.12;
	outColor = vec4(finish(col, uv), 1.0);
}
`;

const CUBE_VERTEX = `#version 300 es
layout(location = 0) in vec2 aCorner;
layout(location = 1) in vec4 aCenterSize;
layout(location = 2) in vec4 aQuat;
layout(location = 3) in vec2 aSeedTwist;
uniform vec2 uProj;
uniform float uFocus;
out vec3 vDir;
flat out vec3 vCenter;
flat out vec4 vQuat;
flat out float vSize;
flat out float vBlur;
flat out float vSeed;
flat out float vTwist;

void main() {
	vec3 c = aCenterSize.xyz;
	float s = aCenterSize.w;
	float depth = -c.z;
	float blur = 0.36 * abs(depth - uFocus) / uFocus;
	float radius = (s * 1.75 + blur) * 1.12;
	vec3 pos = c + vec3(aCorner * radius, 0.0);
	vDir = pos;
	vCenter = c;
	vQuat = aQuat;
	vSize = s;
	vBlur = blur;
	vSeed = aSeedTwist.x;
	vTwist = aSeedTwist.y;
	gl_Position = vec4(pos.x * uProj.x, pos.y * uProj.y, 0.0, depth);
}
`;

const CUBE_FRAGMENT = `${HEADER}
in vec3 vDir;
flat in vec3 vCenter;
flat in vec4 vQuat;
flat in float vSize;
flat in float vBlur;
flat in float vSeed;
flat in float vTwist;
uniform float uNear;
uniform float uFar;
uniform float uFocal;

vec3 qrot(vec4 q, vec3 v) {
	return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v);
}

float mapCube(vec3 p, vec3 ext, float round, float lift, mat2 tw) {
	vec3 pt = p;
	pt.xz = tw * pt.xz;
	float top = sdRoundBox(pt - vec3(0.0, lift, 0.0), ext, round);
	float bottom = sdRoundBox(p + vec3(0.0, lift, 0.0), ext, round);
	return min(top, bottom);
}

void main() {
	vec2 uv = gl_FragCoord.xy / uRes;
	vec4 qi = vec4(-vQuat.xyz, vQuat.w);
	vec3 rdw = normalize(vDir);
	vec3 rd = qrot(qi, rdw);
	vec3 ro = qrot(qi, -vCenter);
	float bound = vSize * 1.75 + vBlur;
	float b = dot(ro, rd);
	float disc = b * b - dot(ro, ro) + bound * bound;
	if (disc < 0.0) {
		discard;
	}
	float sq = sqrt(disc);
	float t = -b - sq;
	float tEnd = -b + sq;
	float depth = -vCenter.z;
	float single = step(fract(vSeed * 7.31), 0.16);
	float shrink = min(vBlur * 0.55, vSize * 0.6);
	float halfSize = vSize - shrink;
	float gap = 0.012 * vSize * (1.0 - single);
	float lift = halfSize * 0.5;
	vec3 ext = vec3(halfSize, halfSize * 0.5 - gap, halfSize);
	float round = min(vSize * 0.13 + shrink * 0.9, ext.y);
	mat2 tw = rot2(vTwist * (1.0 - single));
	float minD = 1e9;
	float hit = 0.0;
	vec3 p = ro;
	vec3 pm = ro;
	for (int i = 0; i < 28; i++) {
		p = ro + rd * t;
		float d = mapCube(p, ext, round, lift, tw);
		if (d < minD) {
			minD = d;
			pm = p;
		}
		if (d < 0.0015 * depth) {
			hit = 1.0;
			break;
		}
		t += d * 0.7 + 0.002;
		if (t > tEnd) {
			break;
		}
	}
	float soft = vBlur + 1.6 * depth / (uRes.y * uFocal);
	float alpha = hit > 0.5 ? 1.0 : 1.0 - smoothstep(0.0, soft, minD);
	if (alpha < 0.003) {
		discard;
	}
	float blurAmt = clamp(vBlur / vSize * 1.6, 0.0, 1.0);

	float isTop = step(0.0, pm.y);
	vec3 pl = pm;
	mat2 twl = rot2(vTwist * (1.0 - single) * isTop);
	pl.xz = twl * pl.xz;
	vec3 pc = pl - vec3(0.0, lift * (isTop * 2.0 - 1.0), 0.0);
	vec3 q = abs(pc) - (ext - round);
	vec3 nl = sign(pc) * normalize(max(q, 0.0) + 1e-5);
	vec3 an = abs(nl);
	vec2 fuv;
	float face;
	if (an.x > an.y && an.x > an.z) {
		fuv = pl.zy;
		face = nl.x > 0.0 ? 0.0 : 3.0;
	} else if (an.y > an.z) {
		fuv = pl.xz;
		face = nl.y > 0.0 ? 1.0 : 4.0;
	} else {
		fuv = pl.xy;
		face = nl.z > 0.0 ? 2.0 : 5.0;
	}
	float kind = fract(vSeed * 11.7);
	float stickered = mix(1.0, face < 2.5 ? 1.0 : step(0.5, kind), single);
	float edgeSoft = 0.04 + blurAmt * 0.45;
	vec2 cell = mix(fract(fuv / halfSize) - 0.5, fuv / halfSize * 0.5, single);
	float sticker = smoothstep(edgeSoft, -edgeSoft, sdRoundSquare(cell, 0.4, 0.1) / 0.5) * stickered;
	sticker *= smoothstep(0.72, 0.93, max(an.x, max(an.y, an.z)));
	sticker = mix(sticker, 0.6 * stickered, blurAmt * blurAmt * 0.8);
	float pick = fract(vSeed * 3.17 + face * 0.39);
	float wave = clamp(uMix * 2.0 - depth / uFar, 0.0, 1.0);
	wave = wave * wave * (3.0 - 2.0 * wave);
	vec3 ca = mix(uFromA, uToA, wave);
	vec3 cb = mix(uFromB, uToB, wave);
	vec3 white = mix(mix(ca, cb, 0.5), vec3(1.0), 0.72);
	vec3 tint = pick < 0.44 ? ca : pick < 0.88 ? cb : white;
	float flash = exp(-pow((depth - 2.0 - uPulseAge * 24.0) * 0.45, 2.0)) * step(uPulseAge, 50.0);

	nl.xz = nl.xz * twl;
	vec3 n = qrot(vQuat, nl);
	vec3 l1 = normalize(vec3(0.55, 0.75, 0.45));
	vec3 l2 = normalize(vec3(-0.7, -0.35, 0.3));
	float d1 = max(dot(n, l1), 0.0);
	float d2 = max(dot(n, l2), 0.0);
	vec3 light = vec3(0.16) + (ca * 0.5 + 0.5) * d1 + cb * d2 * 0.5;
	vec3 body = vec3(0.007) * (0.5 + light);
	vec3 stick = tint * (0.1 + 0.72 * d1 + 0.2 * d2 + 0.5 * flash);
	vec3 col = mix(body, stick, sticker);
	vec3 r = reflect(rdw, n);
	float spec = pow(max(dot(r, l1), 0.0), 36.0) * (1.0 - blurAmt * 0.7);
	float fres = pow(1.0 - max(dot(-rdw, n), 0.0), 3.0);
	col += spec * 0.7 * mix(ca, vec3(1.0), 0.7);
	col += fres * (0.02 + 0.1 * flash) * mix(ca, cb, 0.5 + 0.5 * n.y);

	vec3 avg = mix(ca, cb, step(0.5, fract(vSeed * 5.3))) * (0.27 + 0.4 * flash) + 0.01;
	col = mix(mix(vec3(0.004), avg, blurAmt), mix(col, avg, blurAmt * blurAmt * 0.85), hit);

	float fog = exp(-max(depth - 5.0, 0.0) * 0.1);
	vec3 haze = mix(ca, cb, 0.5) * 0.006;
	col = mix(haze, col, fog);
	alpha *= smoothstep(uFar, uFar - 5.0, depth) * smoothstep(uNear, uNear + 1.4, depth);
	alpha *= mix(1.0, 0.62, blurAmt);

	col *= scrim(uv);
	vec2 vq = uv - 0.5;
	col *= 1.0 - 0.9 * dot(vq, vq);
	col = 1.0 - exp(-col * 1.15);
	col = pow(col, vec3(0.4545));
	float g = hash21(gl_FragCoord.xy + floor(uTime * 24.0) * 17.13);
	col += (g - 0.5) * 0.028;
	col = BASE + col * (1.0 - BASE);
	outColor = vec4(col * alpha, alpha);
}
`;

interface Cubie {
	x: number;
	y: number;
	z: number;
	size: number;
	ax: number;
	ay: number;
	az: number;
	spin: number;
	phase: number;
	driftX: number;
	driftY: number;
	seed: number;
}

function createRandom(seed: number): () => number {
	let s = seed >>> 0;
	return () => {
		s = (s + 0x6d2b79f5) >>> 0;
		let t = s;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

export const createDrift: SceneFactory = (gl) => {
	const atmosphere = createProgram(gl, FULLSCREEN_VERTEX, ATMOSPHERE);
	const atmosphereUniforms = bindFrameUniforms(gl, atmosphere);
	const quad = createFullscreenQuad(gl);
	const program = createProgram(gl, CUBE_VERTEX, CUBE_FRAGMENT);
	const uniforms = bindFrameUniforms(gl, program);
	const uProj = gl.getUniformLocation(program, 'uProj');
	const uFocus = gl.getUniformLocation(program, 'uFocus');
	const uNear = gl.getUniformLocation(program, 'uNear');
	const uFar = gl.getUniformLocation(program, 'uFar');
	const uFocal = gl.getUniformLocation(program, 'uFocal');

	const random = createRandom(20261217);
	const cubies: Cubie[] = [];
	for (let i = 0; i < COUNT; i++) {
		const u = random() * 2 - 1;
		const phi = random() * Math.PI * 2;
		const s = Math.sqrt(1 - u * u);
		cubies.push({
			x: random() * 2 - 1,
			y: random() * 2 - 1,
			z: random(),
			size: 0.17 + random() * random() * 0.36,
			ax: s * Math.cos(phi),
			ay: s * Math.sin(phi),
			az: u,
			spin: (0.12 + random() * 0.3) * (random() < 0.5 ? -1 : 1),
			phase: random() * Math.PI * 2,
			driftX: random() * Math.PI * 2,
			driftY: random() * Math.PI * 2,
			seed: random(),
		});
	}

	const data = new Float32Array(COUNT * STRIDE);
	const order = new Uint16Array(COUNT);
	const depths = new Float32Array(COUNT);
	const sorted = new Float32Array(COUNT * STRIDE);
	const vao = gl.createVertexArray();
	const corners = gl.createBuffer();
	const instances = gl.createBuffer();
	gl.bindVertexArray(vao);
	gl.bindBuffer(gl.ARRAY_BUFFER, corners);
	gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
	gl.enableVertexAttribArray(0);
	gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
	gl.bindBuffer(gl.ARRAY_BUFFER, instances);
	gl.bufferData(gl.ARRAY_BUFFER, sorted.byteLength, gl.DYNAMIC_DRAW);
	const bytes = STRIDE * 4;
	gl.enableVertexAttribArray(1);
	gl.vertexAttribPointer(1, 4, gl.FLOAT, false, bytes, 0);
	gl.vertexAttribDivisor(1, 1);
	gl.enableVertexAttribArray(2);
	gl.vertexAttribPointer(2, 4, gl.FLOAT, false, bytes, 16);
	gl.vertexAttribDivisor(2, 1);
	gl.enableVertexAttribArray(3);
	gl.vertexAttribPointer(3, 2, gl.FLOAT, false, bytes, 32);
	gl.vertexAttribDivisor(3, 1);
	gl.bindVertexArray(null);

	return {
		draw(state: FrameState) {
			gl.disable(gl.BLEND);
			gl.useProgram(atmosphere);
			atmosphereUniforms.apply(state);
			quad.draw(atmosphere);

			const aspect = state.width / state.height;
			const landscape = aspect >= 1;
			const active = state.pulseAge < 50;
			const focal = FOCAL * Math.min(1, 0.42 + aspect * 0.5);
			const spreadX = landscape ? 1.05 : 0.8;
			const spreadY = landscape ? 0.8 : 1.15;
			for (let i = 0; i < COUNT; i++) {
				const c = cubies[i];
				const wrapped =
					(((c.z * DEPTH_RANGE + state.travel * 0.55) % DEPTH_RANGE) + DEPTH_RANGE) %
					DEPTH_RANGE;
				const depth = DEPTH_NEAR + DEPTH_RANGE - wrapped;
				const reach = (depth / focal) * 0.5;
				const bias =
					1 - 2 * Math.pow((1 - (landscape ? c.x : c.y)) / 2, depth < 7 ? 2.2 : 1.5);
				const x =
					(landscape ? bias : c.x) * reach * aspect * spreadX * 1.15 +
					0.25 * Math.sin(state.time * 0.11 + c.driftX) -
					state.pointerX * 0.5 * (8 / depth);
				const y =
					(landscape ? c.y : -bias) * reach * spreadY * 1.15 +
					0.25 * Math.sin(state.time * 0.09 + c.driftY) -
					state.pointerY * 0.35 * (8 / depth);
				const angle = c.phase + c.spin * (state.time * 0.55 + state.travel * 0.45) * 2.2;
				const half = angle * 0.5;
				const sn = Math.sin(half);
				const o = i * STRIDE;
				data[o] = x;
				data[o + 1] = y;
				data[o + 2] = -depth;
				data[o + 3] = c.size;
				data[o + 4] = c.ax * sn;
				data[o + 5] = c.ay * sn;
				data[o + 6] = c.az * sn;
				data[o + 7] = Math.cos(half);
				data[o + 8] = c.seed;
				const idle = state.time * 0.13 + c.seed * 13;
				const fr = idle - Math.floor(idle);
				const e = Math.min(1, Math.max(0, (fr - 0.82) / 0.18));
				const w = active
					? Math.min(1, Math.max(0, state.pulseAge * 1.5 - (depth / DEPTH_RANGE) * 0.6))
					: 0;
				data[o + 9] =
					(Math.floor(idle) +
						e * e * (3 - 2 * e) +
						state.turns +
						state.dir * w * w * (3 - 2 * w)) *
					Math.PI *
					0.5;
				depths[i] = depth;
				order[i] = i;
			}
			order.sort((p, q) => depths[q] - depths[p]);
			for (let i = 0; i < COUNT; i++) {
				const from = order[i] * STRIDE;
				sorted.set(data.subarray(from, from + STRIDE), i * STRIDE);
			}

			gl.useProgram(program);
			uniforms.apply(state);
			const zoom = 1 - 0.16 * state.pulse;
			gl.uniform2f(uProj, (2 * focal * zoom) / aspect, 2 * focal * zoom);
			gl.uniform1f(uFocal, focal);
			gl.uniform1f(uFocus, FOCUS);
			gl.uniform1f(uNear, DEPTH_NEAR);
			gl.uniform1f(uFar, DEPTH_NEAR + DEPTH_RANGE);
			gl.enable(gl.BLEND);
			gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
			gl.bindVertexArray(vao);
			gl.bindBuffer(gl.ARRAY_BUFFER, instances);
			gl.bufferSubData(gl.ARRAY_BUFFER, 0, sorted);
			gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, COUNT);
			gl.bindVertexArray(null);
			gl.disable(gl.BLEND);
		},
		dispose() {
			quad.dispose();
			gl.deleteBuffer(corners);
			gl.deleteBuffer(instances);
			gl.deleteVertexArray(vao);
			gl.deleteProgram(program);
			gl.deleteProgram(atmosphere);
		},
	};
};
