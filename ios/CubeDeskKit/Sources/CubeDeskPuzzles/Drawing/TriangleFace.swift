import CoreGraphics

struct TriangleFace {
	let color: StickerColor
	let corners: [CGPoint]
	let vertices: [SIMD3<Double>]
	var isFront = false

	func stickers(offset: CGPoint) -> [Sticker] {
		Self.triangles.map { triangle in
			let polygon = triangle.map { weights in
				zip(weights, corners).reduce(offset) { point, corner in
					CGPoint(x: point.x + corner.0 / 3 * corner.1.x, y: point.y + corner.0 / 3 * corner.1.y)
				}
			}
			let center = triangle.reduce(SIMD3<Double>.zero) { sum, weights in
				sum + zip(weights, vertices).reduce(.zero) { $0 + $1.0 / 9 * $1.1 }
			}
			return Sticker(center: center, polygon: polygon, color: color, isFront: isFront)
		}
	}

	private static let triangles: [[[Double]]] = {
		var triangles: [[[Double]]] = []
		for a in 0..<3 {
			for b in 0..<(3 - a) {
				let (i, j, k) = (Double(a), Double(b), Double(2 - a - b))
				triangles.append([[i + 1, j, k], [i, j + 1, k], [i, j, k + 1]])
			}
		}
		for a in 0..<2 {
			for b in 0..<(2 - a) {
				let (i, j, k) = (Double(a), Double(b), Double(1 - a - b))
				triangles.append([[i, j + 1, k + 1], [i + 1, j, k + 1], [i + 1, j + 1, k]])
			}
		}
		return triangles
	}()
}
