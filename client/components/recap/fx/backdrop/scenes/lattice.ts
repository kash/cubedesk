import {createShaderScene} from '../gl';
import {HEADER} from '../shaderlib';
import {SceneFactory} from '../types';

const FRAGMENT = `${HEADER}
const float SPEED = 0.22;
const vec3 PATH = vec3(0.5, 0.5, 0.0);

float occupied(vec3 id) {
	vec2 c = abs(id.xy - PATH.xy);
	if (max(c.x, c.y) < 1.0) {
		return 0.0;
	}
	return step(0.8, hash31(id));
}

float twistAngle(vec3 id, float h) {
	float idle = uTime * 0.14 + dot(id, vec3(0.11, 0.17, 0.07)) + h * 0.35;
	float k = floor(idle);
	float f = smoothstep(0.86, 1.0, fract(idle));
	float dz = abs(id.z - uTravel * SPEED);
	float w = pulseWave(dz * 0.07 + h * 0.12, 1.5);
	return (k + f + uTurns + uDir * w) * HALF_PI;
}

vec3 orient(vec3 q, float ax) {
	return ax < 0.33 ? q.yxz : ax < 0.66 ? q : q.xzy;
}

float mapCube(vec3 q, vec3 id) {
	float h = hash31(id);
	float s = mix(0.14, 0.25, hash31(id + 7.7));
	vec3 p = orient(q, hash31(id + 3.1));
	float ang = twistAngle(id, h);
	vec3 pt = p;
	pt.xz = rot2(ang) * pt.xz;
	vec3 ext = vec3(s, s * 0.5 - 0.006, s);
	float dTop = sdRoundBox(pt - vec3(0.0, s * 0.5, 0.0), ext, 0.028);
	float dBot = sdRoundBox(p + vec3(0.0, s * 0.5, 0.0), ext, 0.028);
	return min(dTop, dBot);
}

vec3 background(vec3 rd) {
	float up = rd.y * 0.5 + 0.5;
	vec3 col = uA * 0.004 * smoothstep(0.2, 1.0, up) + uB * 0.004 * smoothstep(0.8, 0.0, up);
	float core = pow(max(rd.z, 0.0), 9.0);
	col += mix(uA, uB, 0.5 + 0.5 * rd.x) * core * (0.045 + 0.1 * uPulse);
	return col;
}

void main() {
	vec2 uv = gl_FragCoord.xy / uRes;
	vec2 sp = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
	float landscape = smoothstep(0.85, 1.15, uRes.x / uRes.y);
	sp -= mix(vec2(0.0, -0.12), vec2(0.2, 0.0), landscape);

	float camZ = uTravel * SPEED;
	vec3 ro = PATH + vec3(0.12 * sin(uTime * 0.13), 0.1 * cos(uTime * 0.11), camZ);
	ro.xy += uPointer * 0.06;
	vec3 rd = normalize(vec3(sp, mix(1.75, 1.25, landscape) * (1.0 - 0.3 * uPulse)));
	float roll = 0.12 * sin(uTime * 0.07) + 0.35 * uTime * 0.02 + uPulse * uDir * 0.12;
	rd.xy = rot2(roll) * rd.xy;
	rd.xz = rot2(-uPointer.x * 0.05) * rd.xz;
	rd.yz = rot2(uPointer.y * 0.04) * rd.yz;

	float t = 0.0;
	float hit = 0.0;
	vec3 id = vec3(0.0);
	vec3 q = vec3(0.0);
	vec3 glow = vec3(0.0);
	for (int i = 0; i < 72; i++) {
		vec3 p = ro + rd * t;
		id = floor(p + 0.5);
		q = p - id;
		vec3 tb = (sign(rd) * 0.5 - q) / rd;
		float tExit = min(tb.x, min(tb.y, tb.z)) + 0.003;
		if (occupied(id) < 0.5) {
			t += tExit;
		} else {
			float d = mapCube(q, id);
			if (d < 0.002 * (1.0 + t)) {
				hit = 1.0;
				break;
			}
			float hc = hash31(id + 5.5);
			float hot = step(0.72, hc);
			glow += mix(uA, uB, step(0.86, hc)) * exp(-d * 11.0) * (0.002 + 0.012 * hot) * exp(-t * 0.2);
			t += min(d, tExit);
		}
		if (t > 15.0) {
			break;
		}
	}

	vec3 bg = background(rd);
	vec3 col = bg;
	if (hit > 0.5) {
		vec2 e = vec2(0.0025, -0.0025);
		vec3 n = normalize(
			e.xyy * mapCube(q + e.xyy, id) +
				e.yyx * mapCube(q + e.yyx, id) +
				e.yxy * mapCube(q + e.yxy, id) +
				e.xxx * mapCube(q + e.xxx, id)
		);
		float h = hash31(id);
		float s = mix(0.14, 0.25, hash31(id + 7.7));
		float ax = hash31(id + 3.1);
		vec3 p = orient(q, ax);
		vec3 nl = orient(n, ax);
		float top = step(0.0, p.y);
		float ang = twistAngle(id, h) * top;
		p.xz = rot2(ang) * p.xz;
		nl.xz = rot2(ang) * nl.xz;
		vec3 an = abs(nl);
		vec2 fuv;
		float face;
		if (an.x > an.y && an.x > an.z) {
			fuv = p.zy;
			face = nl.x > 0.0 ? 0.0 : 1.0;
		} else if (an.y > an.z) {
			fuv = p.xz;
			face = nl.y > 0.0 ? 2.0 : 3.0;
		} else {
			fuv = p.xy;
			face = nl.z > 0.0 ? 4.0 : 5.0;
		}
		vec2 cell = fract(fuv / s) - 0.5;
		float sticker = smoothstep(0.02, -0.02, sdRoundSquare(cell, 0.4, 0.1));
		float domin = max(an.x, max(an.y, an.z));
		sticker *= smoothstep(0.8, 0.95, domin);
		float pick = fract(face * 0.37 + h * 3.0);
		vec3 tint = pick < 0.42 ? uA : pick < 0.84 ? uB : mix(mix(uA, uB, 0.5), vec3(1.0), 0.6);
		vec3 l1 = normalize(vec3(0.45, 0.7, -0.55));
		vec3 l2 = normalize(vec3(-0.6, -0.5, 0.3));
		float d1 = max(dot(n, l1), 0.0);
		float d2 = max(dot(n, l2), 0.0);
		vec3 light = uA * d1 * 0.9 + uB * d2 * 0.6 + vec3(0.25) * d1 + 0.12;
		vec3 body = vec3(0.006) * light;
		float hot = step(0.72, hash31(id + 5.5));
		vec3 stick = tint * (0.06 + 0.7 * d1 + 0.22 * d2 + 0.5 * hot);
		vec3 surf = mix(body, stick, sticker);
		vec3 r = reflect(rd, n);
		float spec = pow(max(dot(r, l1), 0.0), 28.0);
		float fres = pow(1.0 - max(dot(-rd, n), 0.0), 4.0);
		surf += (spec * 0.8 + fres * 0.05) * mix(uA, vec3(1.0), 0.5);
		surf += background(r) * 0.8;
		float fog = exp(-t * 0.21);
		col = mix(bg, surf, fog);
	}
	col += glow;
	col *= 1.0 + 0.5 * uPulse;
	outColor = vec4(finish(col, uv), 1.0);
}
`;

export const createLattice: SceneFactory = (gl) => createShaderScene(gl, FRAGMENT);
