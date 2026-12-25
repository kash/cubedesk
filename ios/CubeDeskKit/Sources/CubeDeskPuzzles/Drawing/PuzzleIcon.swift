import CoreGraphics
import simd

public struct PuzzleIcon: Hashable, Sendable {
	public struct Facet: Hashable, Sendable {
		public let points: [CGPoint]
		public let color: StickerColor
		public let light: Double
	}

	public let facets: [Facet]
	public let cornerRadius: CGFloat

	private static let icons: [String: PuzzleIcon] = {
		var icons = [
			"333mirror": PuzzleIcon(solid: .cube(cuts: [-1, -0.52, 0.2, 1]), gap: 0.024),
			"none": PuzzleIcon(solid: .cube(cuts: [-1, 1]), gap: 0.03),
			"pyram": PuzzleIcon(solid: .pyraminx, gap: 0.026),
			"skewb": PuzzleIcon(solid: .skewb, gap: 0.03),
			"sq1": PuzzleIcon(solid: .square1, gap: 0.026),
			"minx": PuzzleIcon(solid: .megaminx, gap: 0.02),
			"clock": .clock,
		]
		for (id, size) in ["222": 2, "333": 3, "444": 4, "555": 5, "666": 6, "777": 7] {
			let cuts = (0...size).map { Double($0) * 2 / Double(size) - 1 }
			icons[id] = PuzzleIcon(solid: .cube(cuts: cuts), gap: 0.046 - 0.004 * Double(size))
		}
		return icons
	}()

	public static func make(id: String) -> PuzzleIcon? {
		icons[id]
	}

	private init(solid: PuzzleSolid, gap: Double) {
		let faces = solid.faces.compactMap { face -> (light: Double, stickers: [[CGPoint]], color: StickerColor)? in
			let normal = solid.rotation.act(face.normal)
			if normal.z < 0.24 { return nil }
			let stickers = face.stickers.map { sticker in
				sticker.map { point in
					let turned = solid.rotation.act(point)
					return CGPoint(x: turned.x, y: -turned.y)
				}
			}
			return (Self.light(on: normal), stickers, face.color)
		}
		let points = faces.flatMap(\.stickers).flatMap(\.self)
		let (minX, maxX) = (points.map(\.x).min() ?? 0, points.map(\.x).max() ?? 1)
		let (minY, maxY) = (points.map(\.y).min() ?? 0, points.map(\.y).max() ?? 1)
		let scale = 1 / max(maxX - minX, maxY - minY)
		let radius = gap * 0.42
		func place(_ point: CGPoint) -> CGPoint {
			CGPoint(x: 0.5 + (point.x - (minX + maxX) / 2) * scale, y: 0.5 + (point.y - (minY + maxY) / 2) * scale)
		}
		facets = faces.flatMap { face in
			face.stickers.map { sticker in
				Facet(
					points: ScrambleDrawing.inset(sticker.map(place), by: gap / 2 + radius), color: face.color, light: face.light
				)
			}
		}
		cornerRadius = radius
	}

	private init(facets: [Facet]) {
		self.facets = facets
		cornerRadius = 0
	}

	private static func light(on normal: SIMD3<Double>) -> Double {
		let sun = simd_normalize(SIMD3(-0.78, 1.25, 0.52))
		return 0.34 + 0.62 * max(simd_dot(normal, sun), 0)
	}

	private static let clock: PuzzleIcon = {
		func disc(_ x: Double, _ y: Double, _ radius: Double, _ color: StickerColor, _ light: Double) -> Facet {
			let points = (0..<48).map { step in
				let angle = Double(step) * .pi / 24
				return CGPoint(x: x + cos(angle) * radius, y: y + sin(angle) * radius)
			}
			return Facet(points: points, color: color, light: light)
		}
		var facets = [disc(0.5, 0.5, 0.47, .blue, 0.92)]
		for row in 0..<3 {
			for column in 0..<3 {
				let (x, y) = (0.5 + Double(column - 1) * 0.24, 0.5 + Double(row - 1) * 0.24)
				facets.append(disc(x, y, 0.094, .white, 0.08))
				facets.append(Facet(
					points: [
						CGPoint(x: x - 0.024, y: y + 0.02), CGPoint(x: x, y: y - 0.075), CGPoint(x: x + 0.024, y: y + 0.02),
					],
					color: .red, light: 0.92
				))
			}
		}
		return PuzzleIcon(facets: facets)
	}()
}
