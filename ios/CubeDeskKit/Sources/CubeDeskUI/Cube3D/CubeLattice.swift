import CubeDeskPuzzles
import SceneKit

@MainActor
final class CubeLattice {
	let size: Int
	let container = SCNNode()
	private(set) var cubelets: [Cubelet] = []
	private let cache: CubeletGeometryCache

	init(size: Int, cache: CubeletGeometryCache) {
		self.size = size
		self.cache = cache
		container.simdScale = SIMD3(repeating: 3 / Float(size))
		build()
	}

	func reset(showingStickers: Bool = true) {
		for cubelet in cubelets {
			cubelet.position = cubelet.home
			cubelet.orientation = simd_quatf(ix: 0, iy: 0, iz: 0, r: 1)
			cubelet.node.geometry = showingStickers
				? geometry(at: cubelet.home) { face, _, _ in face }
				: cache.geometry(swatches: Array(repeating: 0, count: CubeFace.allCases.count), isDetailed: size <= 4)
			cubelet.place()
		}
	}

	func apply(facelets: [CubeFace]) {
		let perFace = size * size
		guard facelets.count == perFace * 6 else { return }
		for cubelet in cubelets {
			cubelet.position = cubelet.home
			cubelet.orientation = simd_quatf(ix: 0, iy: 0, iz: 0, r: 1)
			cubelet.node.geometry = geometry(at: cubelet.home) { face, row, column in
				facelets[face.rawValue * perFace + row * size + column]
			}
			cubelet.place()
		}
	}

	func cubelets(in turn: LayerTurn) -> [Cubelet] {
		cubelets.filter { holds($0, in: turn) }
	}

	func turn(_ turn: LayerTurn) {
		let rotation = turn.rotation
		for cubelet in cubelets where holds(cubelet, in: turn) { cubelet.turn(by: rotation) }
	}

	private func holds(_ cubelet: Cubelet, in turn: LayerTurn) -> Bool {
		turn.layers.contains((cubelet.position[turn.axis.rawValue] + size - 1) / 2)
	}

	private func build() {
		let extent = size - 1
		let coordinates = Array(stride(from: -extent, through: extent, by: 2))
		for x in coordinates {
			for y in coordinates {
				for z in coordinates where max(abs(x), abs(y), abs(z)) == extent {
					let position = SIMD3(x, y, z)
					let cubelet = Cubelet(
						position: position,
						geometry: geometry(at: position) { face, _, _ in face }
					)
					cubelet.place()
					container.addChildNode(cubelet.node)
					cubelets.append(cubelet)
				}
			}
		}
	}

	private func geometry(at position: SIMD3<Int>, color: (CubeFace, Int, Int) -> CubeFace) -> SCNGeometry {
		let extent = size - 1
		let swatches = CubeFace.allCases.map { face -> UInt8 in
			guard dot(position, face.normal) == extent else { return 0 }
			let row = (dot(position, face.rowDirection) + extent) / 2
			let column = (dot(position, face.columnDirection) + extent) / 2
			return UInt8(color(face, row, column).rawValue + 1)
		}
		return cache.geometry(swatches: swatches, isDetailed: size <= 4)
	}

	private func dot(_ a: SIMD3<Int>, _ b: SIMD3<Int>) -> Int {
		(a &* b).wrappedSum()
	}
}
