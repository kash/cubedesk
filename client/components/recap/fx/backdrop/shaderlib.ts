export const HEADER = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform float uTravel;
uniform vec3 uA;
uniform vec3 uB;
uniform vec3 uFromA;
uniform vec3 uFromB;
uniform vec3 uToA;
uniform vec3 uToB;
uniform float uMix;
uniform float uPulse;
uniform float uPulseAge;
uniform float uTurns;
uniform float uDir;
uniform vec2 uPointer;
out vec4 outColor;

const float PI = 3.14159265;
const float HALF_PI = 1.57079633;
const vec3 BASE = vec3(0.0235, 0.0314, 0.0471);

float hash11(float p) {
	p = fract(p * 0.1031);
	p *= p + 33.33;
	p *= p + p;
	return fract(p);
}

float hash21(vec2 p) {
	vec3 p3 = fract(vec3(p.xyx) * 0.1031);
	p3 += dot(p3, p3.yzx + 33.33);
	return fract((p3.x + p3.y) * p3.z);
}

vec2 hash22(vec2 p) {
	vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
	p3 += dot(p3, p3.yzx + 33.33);
	return fract((p3.xx + p3.yz) * p3.zy);
}

float hash31(vec3 p) {
	p = fract(p * 0.1031);
	p += dot(p, p.zyx + 31.32);
	return fract((p.x + p.y) * p.z);
}

float vnoise(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	vec2 u = f * f * (3.0 - 2.0 * f);
	return mix(
		mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
		mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
		u.y
	);
}

float fbm(vec2 p) {
	float v = 0.0;
	float a = 0.5;
	mat2 m = mat2(0.8, -0.6, 0.6, 0.8);
	for (int i = 0; i < 4; i++) {
		v += a * vnoise(p);
		p = m * p * 2.03 + 11.7;
		a *= 0.5;
	}
	return v;
}

mat2 rot2(float a) {
	float c = cos(a);
	float s = sin(a);
	return mat2(c, -s, s, c);
}

float luma(vec3 c) {
	return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

float sdRoundSquare(vec2 p, float b, float r) {
	vec2 q = abs(p) - b + r;
	return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float sdRoundBox(vec3 p, vec3 b, float r) {
	vec3 q = abs(p) - b + r;
	return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
}

float pulseWave(float delay, float speed) {
	float w = clamp(uPulseAge * speed - delay, 0.0, 1.0);
	w = w * w * (3.0 - 2.0 * w);
	return w * step(uPulseAge, 50.0);
}

float scrim(vec2 uv) {
	float landscape = smoothstep(0.85, 1.15, uRes.x / uRes.y);
	float sx = mix(0.15, 1.0, smoothstep(0.08, 0.8, uv.x));
	float sy = mix(0.15, 1.0, smoothstep(0.62, 0.18, uv.y));
	return mix(sy, sx, landscape);
}

vec3 finish(vec3 col, vec2 uv) {
	col *= scrim(uv);
	vec2 q = uv - 0.5;
	col *= 1.0 - 0.9 * dot(q, q);
	col = max(col, 0.0);
	col = 1.0 - exp(-col * 1.15);
	col = pow(col, vec3(0.4545));
	float g = hash21(gl_FragCoord.xy + floor(uTime * 24.0) * 17.13);
	col += (g - 0.5) * 0.028;
	return BASE + col * (1.0 - BASE);
}
`;
