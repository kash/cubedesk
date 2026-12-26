import SceneKit

struct MeshBuilder {
	private var positions: [SCNVector3] = []
	private var normals: [SCNVector3] = []
	private var coordinates: [CGPoint] = []
	private var indices: [UInt16] = []

	var nextIndex: UInt16 { UInt16(positions.count) }

	mutating func addVertex(_ position: SIMD3<Float>, normal: SIMD3<Float>, swatch: UInt8) {
		positions.append(SCNVector3(position))
		normals.append(SCNVector3(simd_normalize(normal)))
		let coordinate = CubePalette.swatchCoordinate(swatch)
		coordinates.append(CGPoint(x: CGFloat(coordinate.x), y: CGFloat(coordinate.y)))
	}

	mutating func addTriangle(_ a: UInt16, _ b: UInt16, _ c: UInt16) {
		indices.append(contentsOf: [a, b, c])
	}

	func geometry(material: SCNMaterial) -> SCNGeometry {
		let geometry = SCNGeometry(
			sources: [
				SCNGeometrySource(vertices: positions),
				SCNGeometrySource(normals: normals),
				SCNGeometrySource(textureCoordinates: coordinates),
			],
			elements: [SCNGeometryElement(indices: indices, primitiveType: .triangles)]
		)
		geometry.materials = [material]
		return geometry
	}
}
