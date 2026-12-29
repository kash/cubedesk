import CubeDeskPuzzles
import SceneKit

@MainActor
final class CubeletGeometryCache {
	private struct Key: Hashable {
		let swatches: [UInt8]
		let isDetailed: Bool
	}

	private let material: SCNMaterial
	private var geometries: [Key: SCNGeometry] = [:]

	init(material: SCNMaterial) {
		self.material = material
	}

	func geometry(swatches: [UInt8], isDetailed: Bool) -> SCNGeometry {
		let key = Key(swatches: swatches, isDetailed: isDetailed)
		if let cached = geometries[key] { return cached }

		var mesh = MeshBuilder()
		CubeletMesh.appendBody(to: &mesh, segments: isDetailed ? 4 : 2)
		for face in CubeFace.allCases where swatches[face.rawValue] > 0 {
			CubeletMesh.appendSticker(
				to: &mesh,
				face: face,
				swatch: swatches[face.rawValue],
				segments: isDetailed ? 8 : 4
			)
		}
		let geometry = mesh.geometry(material: material)
		geometries[key] = geometry
		return geometry
	}
}
