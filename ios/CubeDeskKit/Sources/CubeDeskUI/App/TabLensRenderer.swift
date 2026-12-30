import Metal
import QuartzCore
import UIKit

struct TabLensState {
	var size = CGSize.zero
	var scale: CGFloat = 1
	var outline: MTLTexture?
	var filled: MTLTexture?
	var target = 0.0
	var duration = 0.3
	var bounce = 0.0
	var liftUntil: CFTimeInterval = 0
	var usesGlass = true
	var animates = true
	var snap = 0
	var count = 1
}

final class TabLensRenderer: @unchecked Sendable {
	static let outset: CGFloat = 12
	static let pillAlpha: CGFloat = 0.27
	static let inactiveWhite: CGFloat = 0.52

	private static let restSize = SIMD2<Double>(60, 36)
	private static let glassSize = SIMD2<Double>(72, 48)
	private static let flatSize = SIMD2<Double>(66, 42)
	private static let magnification = 0.16

	let layer = CAMetalLayer()
	let device: MTLDevice

	private let gpu: TabLensGPU
	private let ticker = TabLensTicker()
	private let link: CADisplayLink
	private let stateLock = NSLock()
	private let frameLock = NSLock()
	private var state = TabLensState()
	private var revision = 0
	private var x = 0.0
	private var velocity = 0.0
	private var lift = 0.0
	private var liftVelocity = 0.0
	private var lastTime: CFTimeInterval?
	private var snapped = -1

	@MainActor
	init?() {
		guard let gpu = TabLensGPU.shared else { return nil }
		self.gpu = gpu
		device = gpu.device
		link = CADisplayLink(target: ticker, selector: #selector(TabLensTicker.fire))
		ticker.renderer = self
		layer.device = gpu.device
		layer.pixelFormat = .bgra8Unorm
		layer.isOpaque = false
		link.isPaused = true
		link.preferredFrameRateRange = CAFrameRateRange(minimum: 60, maximum: 120, preferred: 120)
		ticker.perform(#selector(TabLensTicker.attach), on: TabLensTicker.thread, with: link, waitUntilDone: false)
	}

	deinit {
		ticker.perform(#selector(TabLensTicker.detach), on: TabLensTicker.thread, with: link, waitUntilDone: false)
	}

	var position: Double {
		frameLock.withLock { x }
	}

	func update(_ change: (inout TabLensState) -> Void) {
		stateLock.withLock {
			change(&state)
			revision += 1
			link.isPaused = false
		}
	}

	func render() {
		let state = stateLock.withLock {
			revision += 1
			link.isPaused = false
			return self.state
		}
		frameLock.withLock { _ = frame(at: CACurrentMediaTime(), interval: 0, state: state, isSynchronous: true) }
	}

	fileprivate func tick(_ link: CADisplayLink) {
		let (state, revision) = stateLock.withLock { (self.state, self.revision) }
		let isSettled = frameLock.withLock {
			frame(at: link.targetTimestamp, interval: link.targetTimestamp - link.timestamp, state: state, isSynchronous: false)
		}
		guard isSettled else { return }
		stateLock.withLock {
			if self.revision == revision { link.isPaused = true }
		}
	}

	private func frame(at time: CFTimeInterval, interval: CFTimeInterval, state: TabLensState, isSynchronous: Bool) -> Bool {
		let step = lastTime.map { min(max(time - $0, 0), 0.05) } ?? interval
		lastTime = time
		if snapped != state.snap || !state.animates {
			snapped = state.snap
			x = state.target
			velocity = 0
		}
		let isLifted = state.animates && time < state.liftUntil
		let liftTarget = isLifted ? 1.0 : 0.0
		Self.spring(&x, &velocity, to: state.target, duration: state.duration, bounce: state.bounce, step: step)
		Self.spring(
			&lift, &liftVelocity, to: liftTarget, duration: isLifted ? 0.22 : 0.32, bounce: isLifted ? 0.28 : 0.16, step: step
		)
		let isSettled = abs(x - state.target) < 0.02 && abs(velocity) < 0.5 && abs(lift - liftTarget) < 0.001
			&& abs(liftVelocity) < 0.01 && (!isLifted || state.liftUntil == .infinity)
		if isSettled {
			x = state.target
			velocity = 0
			lift = liftTarget
			liftVelocity = 0
			lastTime = nil
		}
		draw(state, isSynchronous: isSynchronous)
		return isSettled
	}

	private static func spring(
		_ value: inout Double, _ velocity: inout Double, to target: Double, duration: Double, bounce: Double, step: Double
	) {
		let frequency = 2 * Double.pi / duration
		let damping = 2 * (1 - bounce) * frequency
		var remaining = step
		while remaining > 0 {
			let slice = min(remaining, 0.001)
			velocity += (frequency * frequency * (target - value) - damping * velocity) * slice
			value += velocity * slice
			remaining -= slice
		}
	}

	private func draw(_ state: TabLensState, isSynchronous: Bool) {
		guard let outline = state.outline, let filled = state.filled, state.size.width > 0 else { return }
		let outset = Self.outset
		let pixels = CGSize(
			width: ((state.size.width + outset * 2) * state.scale).rounded(),
			height: ((state.size.height + outset * 2) * state.scale).rounded()
		)
		if layer.drawableSize != pixels { layer.drawableSize = pixels }
		if layer.presentsWithTransaction != isSynchronous { layer.presentsWithTransaction = isSynchronous }
		guard let drawable = layer.nextDrawable(), let buffer = gpu.queue.makeCommandBuffer() else { return }
		let pass = MTLRenderPassDescriptor()
		pass.colorAttachments[0].texture = drawable.texture
		pass.colorAttachments[0].loadAction = .clear
		pass.colorAttachments[0].clearColor = MTLClearColor(red: 0, green: 0, blue: 0, alpha: 0)
		pass.colorAttachments[0].storeAction = .store
		guard let encoder = buffer.makeRenderCommandEncoder(descriptor: pass) else { return }
		let lifted = state.usesGlass ? Self.glassSize : Self.flatSize
		let size = Self.restSize + (lifted - Self.restSize) * lift
		var uniforms = TabLensUniforms(
			bar: SIMD4(Float(state.size.width), Float(state.size.height), Float(state.scale), Float(outset)),
			lens: SIMD4(Float(x), Float(state.size.height / 2), Float(size.x), Float(size.y)),
			look: SIMD4(Float(min(max(lift, 0), 1)), Float(1 + Self.magnification * lift), state.usesGlass ? 1 : 0, 0),
			tone: SIMD4(Float(Self.pillAlpha), Float(Self.inactiveWhite), Float(state.count), 0)
		)
		encoder.setRenderPipelineState(gpu.pipeline)
		encoder.setFragmentBytes(&uniforms, length: MemoryLayout<TabLensUniforms>.stride, index: 0)
		encoder.setFragmentTexture(outline, index: 0)
		encoder.setFragmentTexture(filled, index: 1)
		encoder.drawPrimitives(type: .triangle, vertexStart: 0, vertexCount: 3)
		encoder.endEncoding()
		if isSynchronous {
			buffer.commit()
			buffer.waitUntilScheduled()
			drawable.present()
		} else {
			buffer.present(drawable)
			buffer.commit()
		}
	}
}

private final class TabLensTicker: NSObject {
	nonisolated(unsafe) static let thread = {
		let thread = Thread {
			RunLoop.current.add(NSMachPort(), forMode: .default)
			while true {
				autoreleasepool { _ = RunLoop.current.run(mode: .default, before: .distantFuture) }
			}
		}
		thread.name = "TabLens"
		thread.qualityOfService = .userInteractive
		thread.start()
		return thread
	}()

	weak var renderer: TabLensRenderer?

	@objc func fire(_ link: CADisplayLink) {
		autoreleasepool { renderer?.tick(link) }
	}

	@objc func attach(_ link: CADisplayLink) {
		link.add(to: .current, forMode: .default)
	}

	@objc func detach(_ link: CADisplayLink) {
		link.invalidate()
	}
}

private struct TabLensUniforms {
	var bar: SIMD4<Float>
	var lens: SIMD4<Float>
	var look: SIMD4<Float>
	var tone: SIMD4<Float>
}

final class TabLensGPU: @unchecked Sendable {
	static let shared = TabLensGPU()

	let device: MTLDevice
	let queue: MTLCommandQueue
	let pipeline: MTLRenderPipelineState

	private init?() {
		guard let device = MTLCreateSystemDefaultDevice(), let queue = device.makeCommandQueue(),
			let library = try? device.makeLibrary(source: Self.source, options: nil) else { return nil }
		let descriptor = MTLRenderPipelineDescriptor()
		descriptor.vertexFunction = library.makeFunction(name: "lensVertex")
		descriptor.fragmentFunction = library.makeFunction(name: "lensFragment")
		descriptor.colorAttachments[0].pixelFormat = .bgra8Unorm
		guard let pipeline = try? device.makeRenderPipelineState(descriptor: descriptor) else { return nil }
		self.device = device
		self.queue = queue
		self.pipeline = pipeline
	}

	private static let source = """
	#include <metal_stdlib>
	using namespace metal;

	struct Uniforms {
		float4 bar;
		float4 lens;
		float4 look;
		float4 tone;
	};

	struct Vertex {
		float4 position [[position]];
	};

	vertex Vertex lensVertex(uint id [[vertex_id]]) {
		Vertex out;
		out.position = float4(float(id == 1) * 4.0 - 1.0, float(id == 2) * 4.0 - 1.0, 0.0, 1.0);
		return out;
	}

	static float icon(texture2d<float> image, float2 place, float2 size, float pitch, float zoom) {
		constexpr sampler bilinear(filter::linear, address::clamp_to_zero);
		float2 center = float2((floor(place.x / pitch) + 0.5) * pitch, size.y * 0.5);
		return image.sample(bilinear, (center + (place - center) / zoom) / size).r;
	}

	fragment float4 lensFragment(
		Vertex in [[stage_in]],
		constant Uniforms &u [[buffer(0)]],
		texture2d<float> outline [[texture(0)]],
		texture2d<float> filled [[texture(1)]]
	) {
		float2 size = u.bar.xy;
		float scale = u.bar.z;
		float2 place = in.position.xy / scale - u.bar.w;
		float2 offset = place - u.lens.xy;
		float2 extent = u.lens.zw * 0.5;
		float radius = extent.y;
		float2 arm = float2(sign(offset.x) * max(abs(offset.x) - (extent.x - radius), 0.0), offset.y);
		float reach = length(arm);
		float depth = radius - reach;
		float2 normal = reach > 0.001 ? arm / reach : float2(0.0);
		float2 tangent = float2(-normal.y, normal.x);
		float inside = saturate(depth * scale + 0.5);
		float glass = u.look.x * u.look.z;
		float pitch = size.x / u.tone.z;

		float gray = icon(outline, place, size, pitch, 1.0);
		float4 color = float4(float3(u.tone.y * gray), gray) * (1.0 - inside);

		float edge = saturate(1.0 - depth / 7.0);
		float2 pull = normal * glass * 8.0 * edge * edge;
		float2 split = tangent * glass * saturate(1.0 - depth / 9.0) * 1.2;
		float taps[5];
		for (int tap = 0; tap < 5; tap++) {
			float band = float(tap) * 0.5 - 1.0;
			taps[tap] = icon(filled, place - pull * (1.0 + band * 0.09) - split * band, size, pitch, u.look.y);
		}
		float3 white = float3(
			taps[0] * 0.5 + taps[1] * 0.35 + taps[2] * 0.15,
			taps[1] * 0.25 + taps[2] * 0.5 + taps[3] * 0.25,
			taps[2] * 0.15 + taps[3] * 0.35 + taps[4] * 0.5
		);
		float cover = max(white.r, max(white.g, white.b));
		float fill = mix(u.tone.x, 0.051, glass);
		float4 lens = float4(white + fill * (1.0 - white), cover + fill * (1.0 - cover));

		float facing = abs(dot(normal, float2(-0.7071, -0.7071)));
		float shine = glass * (0.086 + 0.616 * pow(facing, 1.17)) * saturate(1.0 - abs(depth - 0.5) / 0.5);
		float3 tint = mix(float3(1.0, 0.92, 0.77), float3(0.875, 0.95, 1.0), saturate(facing * facing + abs(normal.y) - 0.5));
		lens = float4(tint * shine, shine) + lens * (1.0 - shine);
		return color + lens * inside;
	}
	"""
}
