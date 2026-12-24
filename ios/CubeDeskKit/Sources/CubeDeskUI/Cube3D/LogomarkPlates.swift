import CubeDeskPuzzles
import SceneKit

@MainActor
final class LogomarkPlates {
	private struct Pose {
		var center: SIMD2<Float>
		var extent: SIMD2<Float>

		static func mix(_ a: Pose, _ b: Pose, _ amount: Float) -> Pose {
			Pose(
				center: a.center + (b.center - a.center) * amount,
				extent: a.extent + (b.extent - a.extent) * amount
			)
		}
	}

	private struct Plate {
		let node: SCNNode
		let material: SCNMaterial
		let face: CubeFace
		let mark: Pose
		let cube: Pose
		let delay: Float
	}

	private struct FaceRing {
		let face: CubeFace
		let origin: SIMD2<Float>
		let across: SIMD2<Float>
		let down: SIMD2<Float>
		let band: SIMD2<Float>
		let isOpen: Bool
	}

	private static let rings = [
		FaceRing(face: .up, origin: SIMD2(193, 0), across: SIMD2(186, 93), down: SIMD2(-186, 93), band: SIMD2(0.2959, 0.2959), isOpen: false),
		FaceRing(face: .front, origin: SIMD2(0, 114.1), across: SIMD2(182, 91), down: SIMD2(0, 218), band: SIMD2(0.2967, 0.277), isOpen: true),
		FaceRing(face: .right, origin: SIMD2(204, 205.1), across: SIMD2(182, -91), down: SIMD2(0, 218), band: SIMD2(0.2967, 0.277), isOpen: false),
	]

	static let duration: Float = 1.25

	let container = SCNNode()
	private var plates: [Plate] = []
	private var elapsed: Float = 0

	init(palette: CubePalette, material template: SCNMaterial) {
		for ring in Self.rings {
			for row in 0..<3 {
				for column in 0..<3 {
					let material = SCNMaterial()
					material.lightingModel = .physicallyBased
					material.diffuse.contents = template.diffuse.contents
					material.roughness.contents = template.roughness.contents
					material.metalness.contents = template.metalness.contents
					material.diffuse.contents = SwatchImage.make(palette.swatches)
					material.emission.contents = SwatchImage.make([0xFFFFFF])
					var mesh = MeshBuilder()
					CubeletMesh.appendSticker(to: &mesh, face: ring.face, swatch: UInt8(ring.face.rawValue + 1), segments: 8)
					let node = SCNNode(geometry: mesh.geometry(material: material))
					container.addChildNode(node)
					let cube = Pose(
						center: SIMD2(Float(column) - 1, 1 - Float(row)),
						extent: SIMD2(repeating: 1)
					)
					let mark = Self.markPose(ring: ring, row: row, column: column, fallback: cube)
					let depth = simd_length(SIMD2(
						ring.face == .right ? Float(column) : Float(2 - column),
						ring.face == .up ? Float(2 - row) : Float(row)
					))
					plates.append(Plate(node: node, material: material, face: ring.face, mark: mark, cube: cube, delay: depth * 0.12))
				}
			}
		}
		pose()
	}

	func advance(by time: Float) -> Bool {
		elapsed += time
		pose()
		return elapsed >= Self.duration
	}

	private func pose() {
		for plate in plates {
			let morph = Self.ease((elapsed - plate.delay * 0.4) / 0.6)
			let flood = Self.ease((elapsed - 0.22 - plate.delay) / 0.6)
			let pose = Pose.mix(plate.mark, plate.cube, morph)
			let across = SIMD3<Float>(plate.face.columnDirection)
			let up = -SIMD3<Float>(plate.face.rowDirection)
			let normal = SIMD3<Float>(plate.face.normal)
			plate.node.simdPosition = across * pose.center.x + up * pose.center.y + normal * 1.002
			plate.node.simdScale = simd_abs(across) * pose.extent.x + simd_abs(up) * pose.extent.y + simd_abs(normal)
			plate.node.isHidden = pose.extent.min() < 0.01
			plate.material.emission.intensity = elapsed > 0 ? CGFloat(1 - flood) : 0
		}
	}

	private static func ease(_ progress: Float) -> Float {
		let clamped = simd_clamp(progress, 0, 1)
		return clamped * clamped * (3 - 2 * clamped)
	}

	private static func markPose(ring: FaceRing, row: Int, column: Int, fallback: Pose) -> Pose {
		if column == 1, row == 1 { return Pose(center: fallback.center, extent: .zero) }
		if ring.isOpen, column == 2, row == 1 {
			return Pose(center: SIMD2(fallback.center.x + 0.45, fallback.center.y), extent: SIMD2(0, 1))
		}
		let columns: [Float] = [0, ring.band.x, 1 - ring.band.x, 1]
		let rows: [Float] = [0, ring.band.y, 1 - ring.band.y, 1]
		let topLeft = facePoint(ring, columns[column], rows[row])
		let bottomRight = facePoint(ring, columns[column + 1], rows[row + 1])
		return Pose(
			center: (topLeft + bottomRight) / 2,
			extent: simd_abs(bottomRight - topLeft) / CubeletMesh.stickerSize
		)
	}

	private static func facePoint(_ ring: FaceRing, _ u: Float, _ v: Float) -> SIMD2<Float> {
		let scale = Logomark.size.x / 2 * Float(2).squareRoot() / 3
		let target = (ring.origin + ring.across * u + ring.down * v - Logomark.size / 2) / scale
		let across = CubeAngle.logomark.project(SIMD3<Float>(ring.face.columnDirection))
		let up = CubeAngle.logomark.project(-SIMD3<Float>(ring.face.rowDirection))
		let plane = CubeAngle.logomark.project(SIMD3<Float>(ring.face.normal) * 1.5)
		let offset = SIMD2(target.x, -target.y) - plane
		return simd_float2x2(across, up).inverse * offset
	}
}
