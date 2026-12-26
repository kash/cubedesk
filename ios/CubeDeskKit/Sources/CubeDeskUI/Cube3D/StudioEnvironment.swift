import CoreGraphics
import Foundation
import simd

enum StudioEnvironment {
	private struct Softbox {
		private let direction: SIMD3<Float>
		private let right: SIMD3<Float>
		private let up: SIMD3<Float>
		private let size: SIMD2<Float>
		private let feather: Float
		private let intensity: Float

		init(toward direction: SIMD3<Float>, size: SIMD2<Float>, roll: Float = 0, feather: Float, intensity: Float) {
			let direction = simd_normalize(direction)
			let reference: SIMD3<Float> = abs(direction.y) > 0.9 ? SIMD3(0, 0, -1) : SIMD3(0, 1, 0)
			let level = simd_normalize(simd_cross(reference, direction))
			let turn = simd_quatf(angle: roll * .pi / 180, axis: direction)
			self.direction = direction
			right = turn.act(level)
			up = turn.act(simd_cross(direction, level))
			self.size = size
			self.feather = feather
			self.intensity = intensity
		}

		func light(from ray: SIMD3<Float>) -> Float {
			let facing = simd_dot(ray, direction)
			guard facing > 0 else { return 0 }
			let x = abs(simd_dot(ray, right) / facing)
			let y = abs(simd_dot(ray, up) / facing)
			let horizontal = 1 - simd_smoothstep(size.x - feather, size.x + feather, x)
			let vertical = 1 - simd_smoothstep(size.y - feather, size.y + feather, y)
			return intensity * horizontal * vertical
		}
	}

	private static let softboxes = [
		Softbox(toward: SIMD3(-0.35, 0.55, 1), size: SIMD2(0.7, 0.42), feather: 0.2, intensity: 1.45),
		Softbox(toward: SIMD3(0.75, 0.2, 1), size: SIMD2(0.5, 0.7), feather: 0.25, intensity: 1.2),
		Softbox(toward: SIMD3(-0.4, 0.47, -1), size: SIMD2(0.62, 0.46), roll: 14, feather: 0.03, intensity: 1.15),
		Softbox(toward: SIMD3(-1, 0.09, -0.12), size: SIMD2(0.56, 0.6), roll: -16, feather: 0.03, intensity: 1.4),
		Softbox(toward: SIMD3(1, 0.36, -0.42), size: SIMD2(0.36, 0.52), roll: -24, feather: 0.03, intensity: 2.3),
	]

	private static let width = 512
	private static let height = 256

	static let image = makeImage()

	private static func renderPixels() -> Data {
		var pixels = [Float](repeating: 1, count: width * height * 4)
		let headings = (0..<width).map { column in
			let azimuth = (Float(column) + 0.5) / Float(width) * 2 * .pi
			return SIMD2(cos(azimuth), sin(azimuth))
		}
		pixels.withUnsafeMutableBufferPointer { buffer in
			nonisolated(unsafe) let pixels = buffer
			DispatchQueue.concurrentPerform(iterations: height) { row in
				let polar = (Float(row) + 0.5) / Float(height) * .pi
				for column in 0..<width {
					let ray = SIMD3(sin(polar) * headings[column].x, cos(polar), sin(polar) * headings[column].y)
					let ambient = 0.04 + 0.08 * max(ray.y, 0) + 1.1 * simd_smoothstep(-0.84, -0.97, ray.z)
					let light = softboxes.reduce(ambient) { $0 + $1.light(from: ray) }
					let index = (row * width + column) * 4
					pixels[index] = light
					pixels[index + 1] = light
					pixels[index + 2] = light
				}
			}
		}
		return pixels.withUnsafeBufferPointer { Data(buffer: $0) }
	}

	private static func makeImage() -> CGImage? {
		guard
			let space = CGColorSpace(name: CGColorSpace.extendedLinearSRGB),
			let provider = CGDataProvider(data: renderPixels() as CFData)
		else { return nil }
		let info = CGBitmapInfo.floatComponents.rawValue
			| CGBitmapInfo.byteOrder32Little.rawValue
			| CGImageAlphaInfo.noneSkipLast.rawValue
		return CGImage(
			width: width,
			height: height,
			bitsPerComponent: 32,
			bitsPerPixel: 128,
			bytesPerRow: width * 16,
			space: space,
			bitmapInfo: CGBitmapInfo(rawValue: info),
			provider: provider,
			decode: nil,
			shouldInterpolate: true,
			intent: .defaultIntent
		)
	}
}
