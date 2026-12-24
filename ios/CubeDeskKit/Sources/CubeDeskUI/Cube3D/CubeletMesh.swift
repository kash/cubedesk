import CubeDeskPuzzles
import SceneKit

enum CubeletMesh {
	static let cubeletSize: Float = 0.985
	static let cornerRadius: Float = 0.085
	static let stickerSize: Float = 0.83
	static let stickerRadius: Float = 0.15
	static let stickerHeight: Float = 0.012

	static func appendBody(to mesh: inout MeshBuilder, segments: Int) {
		let half = cubeletSize / 2
		let flat = half - cornerRadius
		var steps: [Float] = []
		for index in 0...segments {
			let angle = Float(index) / Float(segments) * .pi / 4
			steps.append(-flat - cornerRadius * tan(.pi / 4 - angle))
		}
		steps += steps.reversed().map { -$0 }

		for face in CubeFace.allCases {
			let normal = SIMD3<Float>(face.normal)
			let across = SIMD3<Float>(face.columnDirection)
			let down = SIMD3<Float>(face.rowDirection)
			let base = mesh.nextIndex
			for row in steps {
				for column in steps {
					let point = normal * half + across * column + down * row
					let core = simd_clamp(point, SIMD3(repeating: -flat), SIMD3(repeating: flat))
					let direction = simd_normalize(point - core)
					mesh.addVertex(core + direction * cornerRadius, normal: direction, swatch: 0)
				}
			}
			let count = UInt16(steps.count)
			for row in 0..<(count - 1) {
				for column in 0..<(count - 1) {
					let corner = base + row * count + column
					mesh.addTriangle(corner, corner + count, corner + 1)
					mesh.addTriangle(corner + 1, corner + count, corner + count + 1)
				}
			}
		}
	}

	static func appendSticker(to mesh: inout MeshBuilder, face: CubeFace, swatch: UInt8, segments: Int) {
		let normal = SIMD3<Float>(face.normal)
		let across = SIMD3<Float>(face.columnDirection)
		let up = -SIMD3<Float>(face.rowDirection)
		let half = stickerSize / 2
		let surface = cubeletSize / 2
		let rings: [(inset: Float, height: Float, tilt: Float)] = [
			(0, 0, 1.6),
			(0.006, stickerHeight * 0.7, 0.7),
			(0.02, stickerHeight, 0.11),
			(0.06, stickerHeight + 0.001, 0.055),
			(0.12, stickerHeight + 0.002, 0.03),
			(0.2, stickerHeight + 0.002, 0.012),
		]

		let base = mesh.nextIndex
		var ringSize: UInt16 = 0
		for ring in rings {
			let outline = roundedOutline(half: half - ring.inset, radius: max(stickerRadius - ring.inset, 0.03), segments: segments)
			ringSize = UInt16(outline.count)
			for point in outline {
				let offset = across * point.position.x + up * point.position.y
				let outward = across * point.direction.x + up * point.direction.y
				mesh.addVertex(
					normal * (surface + ring.height) + offset,
					normal: normal + outward * ring.tilt,
					swatch: swatch
				)
			}
		}
		let center = mesh.nextIndex
		mesh.addVertex(normal * (surface + stickerHeight + 0.003), normal: normal, swatch: swatch)

		for ring in 0..<UInt16(rings.count - 1) {
			for index in 0..<ringSize {
				let next = (index + 1) % ringSize
				let outer = base + ring * ringSize
				let inner = outer + ringSize
				mesh.addTriangle(outer + index, outer + next, inner + index)
				mesh.addTriangle(inner + index, outer + next, inner + next)
			}
		}
		let innermost = base + UInt16(rings.count - 1) * ringSize
		for index in 0..<ringSize {
			mesh.addTriangle(center, innermost + index, innermost + (index + 1) % ringSize)
		}
	}

	private static func roundedOutline(
		half: Float,
		radius: Float,
		segments: Int
	) -> [(position: SIMD2<Float>, direction: SIMD2<Float>)] {
		let corners: [SIMD2<Float>] = [SIMD2(1, 1), SIMD2(-1, 1), SIMD2(-1, -1), SIMD2(1, -1)]
		return corners.enumerated().flatMap { quadrant, corner in
			(0...segments).map { step in
				let angle = (Float(quadrant) + Float(step) / Float(segments)) * .pi / 2
				let direction = SIMD2(cos(angle), sin(angle))
				return (corner * (half - radius) + direction * radius, direction)
			}
		}
	}
}
