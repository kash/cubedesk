import {
	Camera,
	Color,
	CustomBlending,
	LinearFilter,
	Mesh,
	MeshBasicMaterial,
	OneFactor,
	OrthographicCamera,
	PlaneGeometry,
	RGBAFormat,
	Scene,
	ShaderMaterial,
	Vector2,
	Vector3,
	WebGLRenderer,
	WebGLRenderTarget,
	ZeroFactor,
} from 'three';

export const LAYER_SOLID = 0;
export const LAYER_GLOW = 1;
export const LAYER_FX = 2;

const QUAD_VERTEX = `
varying vec2 vUv;
void main() {
	vUv = uv;
	gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const BLUR_FRAGMENT = `
uniform sampler2D tMap;
uniform vec2 uDirection;
varying vec2 vUv;
void main() {
	vec3 sum = vec3(0.0);
	float total = 0.0;
	for (int i = -6; i <= 6; i++) {
		float x = float(i);
		float w = exp(-x * x / 8.0);
		sum += texture2D(tMap, vUv + uDirection * x).rgb * w;
		total += w;
	}
	gl_FragColor = vec4(sum / total, 1.0);
}
`;

const COMPOSITE_FRAGMENT = `
uniform sampler2D tNear;
uniform sampler2D tFar;
uniform float uNear;
uniform float uFar;
varying vec2 vUv;
float hash(vec2 p) {
	return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}
void main() {
	vec3 glow = texture2D(tNear, vUv).rgb * uNear + texture2D(tFar, vUv).rgb * uFar;
	glow += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
	gl_FragColor = vec4(max(glow, 0.0), 0.0);
}
`;

const PLATE_VERTEX = `
varying vec3 vWorld;
void main() {
	vec4 world = modelMatrix * vec4(position, 1.0);
	vWorld = world.xyz;
	gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const PLATE_FRAGMENT = `
uniform vec3 uCenter;
uniform float uScale;
uniform float uSpread;
uniform vec3 uAccent;
uniform vec3 uAccent2;
uniform float uIntensity;
uniform float uTime;
varying vec3 vWorld;
void main() {
	float d = length(vWorld - uCenter) / (uScale * (1.0 + uSpread));
	vec3 normal = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
	float grazing = 1.0 - abs(dot(normal, normalize(cameraPosition - vWorld)));
	float core = exp(-d * d * 1.6);
	float body = 0.14 + 0.86 * exp(-d * d * 0.7) + pow(grazing, 3.0) * 1.15;
	float rings = 0.86 + 0.14 * sin(d * 15.0 - uTime * 2.4);
	vec3 color = mix(uAccent2, uAccent, smoothstep(0.45, 1.55, d)) * body * rings;
	color += vec3(1.0, 0.96, 0.9) * core * 0.45;
	color *= uIntensity;
	float peak = max(color.r, max(color.g, color.b));
	float over = max(peak - 1.0, 0.0);
	color = color / max(peak, 1.0) + vec3(over / (1.0 + over)) * 0.55;
	gl_FragColor = vec4(color, 1.0);
}
`;

const HALO_VERTEX = `
varying vec2 vUv;
void main() {
	vUv = uv;
	gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const HALO_FRAGMENT = `
uniform vec3 uColor;
uniform vec3 uColor2;
uniform float uStrength;
uniform float uPower;
varying vec2 vUv;
float hash(vec2 p) {
	return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}
void main() {
	vec2 p = vUv * 2.0 - 1.0;
	float r = length(p);
	float a = pow(max(1.0 - r, 0.0), uPower);
	vec3 color = mix(uColor2, uColor, smoothstep(-0.7, 0.7, p.x * 0.7 - p.y * 0.7));
	vec3 glow = color * a * uStrength;
	glow += (hash(gl_FragCoord.xy) - 0.5) / 255.0 * step(0.001, a);
	gl_FragColor = vec4(max(glow, 0.0), 0.0);
}
`;

const RING_FRAGMENT = `
uniform vec3 uColor;
uniform float uProgress;
uniform float uStrength;
varying vec2 vUv;
void main() {
	vec2 p = vUv * 2.0 - 1.0;
	float r = length(p);
	float radius = mix(0.12, 0.92, uProgress);
	float width = mix(0.05, 0.012, uProgress);
	float band = exp(-pow((r - radius) / width, 2.0));
	float inner = smoothstep(radius, radius - 0.35, r) * smoothstep(0.0, radius, r) * 0.12;
	float fade = pow(1.0 - uProgress, 1.6);
	vec3 glow = (uColor * 0.8 + 0.2) * (band + inner) * fade * uStrength;
	gl_FragColor = vec4(glow, 0.0);
}
`;

const SPARK_VERTEX = `
attribute vec3 aVelocity;
attribute vec3 aColor;
attribute float aSeed;
attribute float aStart;
uniform float uTime;
uniform float uSize;
varying vec3 vColor;
varying float vFade;
void main() {
	float age = uTime - aStart;
	float life = 0.55 + aSeed * 1.25;
	float t = clamp(age / life, 0.0, 1.0);
	float travel = (1.0 - exp(-3.2 * age)) / 3.2;
	vec3 p = position + aVelocity * travel;
	p.y -= age * age * (0.35 + aSeed * 0.5);
	vColor = aColor;
	vFade = pow(1.0 - t, 1.5) * smoothstep(0.0, 0.05, age) * step(0.0, age);
	vec4 mv = modelViewMatrix * vec4(p, 1.0);
	gl_Position = projectionMatrix * mv;
	gl_PointSize = uSize * (0.8 + aSeed * 0.7) * (0.4 + 0.6 * vFade) / -mv.z;
}
`;

const SPARK_FRAGMENT = `
varying vec3 vColor;
varying float vFade;
void main() {
	vec2 p = gl_PointCoord * 2.0 - 1.0;
	float r = length(p);
	float a = exp(-r * r * 6.0) * 0.55 + exp(-r * r * 60.0) * 1.6;
	a *= smoothstep(1.0, 0.7, r);
	gl_FragColor = vec4((vColor * 0.85 + 0.15) * a * vFade, 0.0);
}
`;

function additive(material: ShaderMaterial): ShaderMaterial {
	material.blending = CustomBlending;
	material.blendSrc = OneFactor;
	material.blendDst = OneFactor;
	material.blendSrcAlpha = ZeroFactor;
	material.blendDstAlpha = OneFactor;
	material.depthWrite = false;
	material.transparent = true;
	material.toneMapped = false;
	return material;
}

export function createPlateMaterial(): ShaderMaterial {
	return new ShaderMaterial({
		vertexShader: PLATE_VERTEX,
		fragmentShader: PLATE_FRAGMENT,
		uniforms: {
			uCenter: {value: new Vector3()},
			uScale: {value: 1},
			uSpread: {value: 0},
			uAccent: {value: new Color(0x4da3ff)},
			uAccent2: {value: new Color(0xa78bfa)},
			uIntensity: {value: 1},
			uTime: {value: 0},
		},
		extensions: {derivatives: true},
		toneMapped: false,
	});
}

export function createHaloMaterial(power: number): ShaderMaterial {
	return additive(
		new ShaderMaterial({
			vertexShader: HALO_VERTEX,
			fragmentShader: HALO_FRAGMENT,
			uniforms: {
				uColor: {value: new Color(0x4da3ff)},
				uColor2: {value: new Color(0xa78bfa)},
				uStrength: {value: 0.3},
				uPower: {value: power},
			},
			depthTest: false,
		}),
	);
}

export function createRingMaterial(): ShaderMaterial {
	return additive(
		new ShaderMaterial({
			vertexShader: HALO_VERTEX,
			fragmentShader: RING_FRAGMENT,
			uniforms: {
				uColor: {value: new Color(0x4da3ff)},
				uProgress: {value: 0},
				uStrength: {value: 1},
			},
			depthTest: false,
		}),
	);
}

export function createSparkMaterial(): ShaderMaterial {
	const material = additive(
		new ShaderMaterial({
			vertexShader: SPARK_VERTEX,
			fragmentShader: SPARK_FRAGMENT,
			uniforms: {
				uTime: {value: 0},
				uSize: {value: 100},
			},
		}),
	);
	material.blending = CustomBlending;
	return material;
}

export class GlowPipeline {
	private readonly renderer: WebGLRenderer;
	private readonly source: WebGLRenderTarget;
	private readonly nearA: WebGLRenderTarget;
	private readonly nearB: WebGLRenderTarget;
	private readonly farA: WebGLRenderTarget;
	private readonly farB: WebGLRenderTarget;
	private readonly quadScene = new Scene();
	private readonly quadCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
	private readonly quadGeometry = new PlaneGeometry(2, 2);
	private readonly quad: Mesh;
	private readonly blur: ShaderMaterial;
	private readonly composite: ShaderMaterial;
	private readonly occluder = new MeshBasicMaterial({color: 0x000000});
	private readonly direction = new Vector2();

	nearStrength = 0.6;
	farStrength = 0.7;

	constructor(renderer: WebGLRenderer) {
		this.renderer = renderer;
		const options = {
			minFilter: LinearFilter,
			magFilter: LinearFilter,
			format: RGBAFormat,
			depthBuffer: false,
			stencilBuffer: false,
		};
		this.source = new WebGLRenderTarget(4, 4, {...options, depthBuffer: true});
		this.nearA = new WebGLRenderTarget(4, 4, options);
		this.nearB = new WebGLRenderTarget(4, 4, options);
		this.farA = new WebGLRenderTarget(4, 4, options);
		this.farB = new WebGLRenderTarget(4, 4, options);
		this.blur = new ShaderMaterial({
			vertexShader: QUAD_VERTEX,
			fragmentShader: BLUR_FRAGMENT,
			uniforms: {tMap: {value: null}, uDirection: {value: this.direction}},
			depthTest: false,
			depthWrite: false,
		});
		this.composite = additive(
			new ShaderMaterial({
				vertexShader: QUAD_VERTEX,
				fragmentShader: COMPOSITE_FRAGMENT,
				uniforms: {
					tNear: {value: this.nearB.texture},
					tFar: {value: this.farB.texture},
					uNear: {value: 1},
					uFar: {value: 1},
				},
				depthTest: false,
			}),
		);
		this.quad = new Mesh(this.quadGeometry, this.blur);
		this.quad.frustumCulled = false;
		this.quadScene.add(this.quad);
	}

	setSize(width: number, height: number) {
		const w = Math.max(2, Math.round(width / 2));
		const h = Math.max(2, Math.round(height / 2));
		this.source.setSize(w, h);
		this.nearA.setSize(Math.max(2, w >> 1), Math.max(2, h >> 1));
		this.nearB.setSize(Math.max(2, w >> 1), Math.max(2, h >> 1));
		this.farA.setSize(Math.max(2, w >> 3), Math.max(2, h >> 3));
		this.farB.setSize(Math.max(2, w >> 3), Math.max(2, h >> 3));
	}

	render(scene: Scene, camera: Camera) {
		const renderer = this.renderer;
		const mask = camera.layers.mask;

		renderer.setRenderTarget(this.source);
		renderer.setClearColor(0x000000, 0);
		renderer.clear();
		renderer.autoClear = false;
		camera.layers.set(LAYER_SOLID);
		scene.overrideMaterial = this.occluder;
		renderer.render(scene, camera);
		scene.overrideMaterial = null;
		camera.layers.set(LAYER_GLOW);
		renderer.render(scene, camera);
		camera.layers.mask = mask;
		renderer.autoClear = true;

		this.quad.material = this.blur;
		this.pass(this.source, this.nearA, 1, 0);
		this.pass(this.nearA, this.nearB, 0, 1);
		this.pass(this.nearB, this.nearA, 2, 0);
		this.pass(this.nearA, this.nearB, 0, 2);
		this.pass(this.nearB, this.farA, 1, 0);
		this.pass(this.farA, this.farB, 0, 1);
		this.pass(this.farB, this.farA, 2, 0);
		this.pass(this.farA, this.farB, 0, 2);
		renderer.setRenderTarget(null);
	}

	compose() {
		const renderer = this.renderer;
		this.composite.uniforms.uNear.value = this.nearStrength;
		this.composite.uniforms.uFar.value = this.farStrength;
		this.quad.material = this.composite;
		renderer.autoClear = false;
		renderer.render(this.quadScene, this.quadCamera);
		renderer.autoClear = true;
	}

	dispose() {
		this.source.dispose();
		this.nearA.dispose();
		this.nearB.dispose();
		this.farA.dispose();
		this.farB.dispose();
		this.quadGeometry.dispose();
		this.blur.dispose();
		this.composite.dispose();
		this.occluder.dispose();
	}

	private pass(from: WebGLRenderTarget, to: WebGLRenderTarget, dx: number, dy: number) {
		this.blur.uniforms.tMap.value = from.texture;
		this.direction.set(dx / to.width, dy / to.height);
		this.renderer.setRenderTarget(to);
		this.renderer.render(this.quadScene, this.quadCamera);
	}
}
