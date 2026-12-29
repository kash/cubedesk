import simd

struct PuzzleSolid {
	struct Face {
		let color: StickerColor
		let normal: SIMD3<Double>
		let stickers: [[SIMD3<Double>]]
	}

	private struct Plane {
		let color: StickerColor
		let normal: SIMD3<Double>
		let right: SIMD3<Double>
		let down: SIMD3<Double>

		func point(_ x: Double, _ y: Double) -> SIMD3<Double> { normal + right * x + down * y }

		func face(_ stickers: [[(Double, Double)]]) -> Face {
			Face(color: color, normal: normal, stickers: stickers.map { $0.map(point) })
		}
	}

	private static let up = Plane(color: .white, normal: [0, 1, 0], right: [1, 0, 0], down: [0, 0, 1])
	private static let front = Plane(color: .green, normal: [0, 0, 1], right: [1, 0, 0], down: [0, -1, 0])
	private static let right = Plane(color: .red, normal: [1, 0, 0], right: [0, 0, -1], down: [0, -1, 0])

	let faces: [Face]
	let rotation: simd_quatd

	private init(faces: [Face], yaw: Double = -45, pitch: Double = 35.264) {
		self.faces = faces
		rotation = simd_quatd(angle: pitch * .pi / 180, axis: [1, 0, 0]) * simd_quatd(angle: yaw * .pi / 180, axis: [0, 1, 0])
	}

	static func cube(cuts: [Double]) -> PuzzleSolid {
		let spans = zip(cuts, cuts.dropFirst()).map { ($0, $1) }
		let cells = spans.flatMap { row in spans.map { column in rectangle(column, row) } }
		return PuzzleSolid(faces: [up, front, right].map { $0.face(cells) })
	}

	static let skewb = PuzzleSolid(faces: [up, front, right].map { plane in
		plane.face([
			[(0, -1), (1, 0), (0, 1), (-1, 0)],
			[(-1, -1), (0, -1), (-1, 0)],
			[(1, -1), (1, 0), (0, -1)],
			[(1, 1), (0, 1), (1, 0)],
			[(-1, 1), (-1, 0), (0, 1)],
		])
	})

	static let square1: PuzzleSolid = {
		let cut = tan(Double.pi / 12)
		let columns = [(-1, -cut), (-cut, cut), (cut, 1)]
		let sides = [(-1, -0.34), (0.34, 1)].flatMap { row in columns.map { rectangle($0, row) } }
		let middle = [rectangle((-1, -cut), (-0.34, 0.34)), rectangle((-cut, 1), (-0.34, 0.34))]
		var pieces: [[(Double, Double)]] = []
		for quarter in 0..<4 {
			func turn(_ point: (Double, Double)) -> (Double, Double) {
				(0..<quarter).reduce(point) { point, _ in (-point.1, point.0) }
			}
			pieces.append([(0, 0), (-cut, -1), (cut, -1)].map(turn))
			pieces.append([(0, 0), (cut, -1), (1, -1), (1, -cut)].map(turn))
		}
		return PuzzleSolid(faces: [up.face(pieces), front.face(sides + middle), right.face(sides + middle)])
	}()

	static let pyraminx: PuzzleSolid = {
		let top: SIMD3<Double> = [0, 1, 0]
		let corners = (0..<3).map { index in
			let angle = Double(index) * 2 * .pi / 3
			return SIMD3(sin(angle) * 0.9428, -1.0 / 3, cos(angle) * 0.9428)
		}
		let faces = [
			triangle(top, corners[2], corners[0], color: .green),
			triangle(top, corners[0], corners[1], color: .red),
		]
		return PuzzleSolid(faces: faces, yaw: 0, pitch: 14)
	}()

	static let fto: PuzzleSolid = {
		let top: SIMD3<Double> = [0, 1, 0]
		let left: SIMD3<Double> = [-1, 0, 0]
		let front: SIMD3<Double> = [0, 0, 1]
		let faces = [
			triangle(top, left, front, color: .white),
			triangle(top, front, -left, color: .red),
			triangle(-top, -left, front, color: .green),
			triangle(-top, front, left, color: .purple),
		]
		return PuzzleSolid(faces: faces, yaw: -6, pitch: 10)
	}()

	private static func triangle(
		_ top: SIMD3<Double>, _ left: SIMD3<Double>, _ right: SIMD3<Double>, color: StickerColor
	) -> Face {
		let normal = simd_normalize(simd_cross(left - top, right - top))
		func point(_ row: Int, _ column: Int) -> SIMD3<Double> {
			top + (left - top) * (Double(row) / 3) + (right - left) * (Double(column) / 3)
		}
		var stickers: [[SIMD3<Double>]] = []
		for row in 0..<3 {
			for column in 0...row {
				stickers.append([point(row, column), point(row + 1, column + 1), point(row + 1, column)])
				if column < row { stickers.append([point(row, column), point(row, column + 1), point(row + 1, column + 1)]) }
			}
		}
		return Face(color: color, normal: normal, stickers: stickers)
	}

	static let megaminx: PuzzleSolid = {
		let golden = (1 + 5.0.squareRoot()) / 2
		var normals: [SIMD3<Double>] = []
		for a in [-1.0, 1] {
			for b in [-golden, golden] { normals += [[0, a, b], [a, b, 0], [b, 0, a]] }
		}
		normals = normals.map(simd_normalize)
		let lead = normals.first { $0.x == 0 && $0.y > 0 && $0.z > 0 } ?? [0, 0, 1]
		let colors: [StickerColor] = [.white, .green, .red, .blue, .yellow, .purple, .orange, .pink, .cream, .lightBlue, .darkGreen, .gray]
		let ordered = normals.sorted { simd_dot($0, lead) > simd_dot($1, lead) }
		let faces = ordered.enumerated().map { index, normal in
			let neighbors = normals.filter { abs(simd_dot($0, normal) - 1 / 5.0.squareRoot()) < 0.01 }
			let first = simd_normalize(neighbors[0] - normal * simd_dot(neighbors[0], normal))
			let second = simd_cross(normal, first)
			let corners = (0..<5).map { corner in
				let angle = (Double(corner) * 0.4 + 0.2) * .pi
				return normal + (first * cos(angle) + second * sin(angle)) * 0.7639
			}
			return Face(color: colors[index], normal: normal, stickers: pentagon(corners))
		}
		return PuzzleSolid(faces: faces, yaw: 0, pitch: 20)
	}()

	private static func pentagon(_ corners: [SIMD3<Double>]) -> [[SIMD3<Double>]] {
		let near = (0..<5).map { mix(corners[$0], corners[($0 + 1) % 5], 0.38) }
		let far = (0..<5).map { mix(corners[$0], corners[($0 + 1) % 5], 0.62) }
		let center = corners.reduce(.zero, +) / 5
		let inner = (0..<5).map { mix(corners[$0], center, 0.55) }
		var stickers = [inner]
		for index in 0..<5 {
			stickers.append([corners[index], near[index], inner[index], far[(index + 4) % 5]])
			stickers.append([near[index], far[index], inner[(index + 1) % 5], inner[index]])
		}
		return stickers
	}

	private static func rectangle(_ x: (Double, Double), _ y: (Double, Double)) -> [(Double, Double)] {
		[(x.0, y.0), (x.1, y.0), (x.1, y.1), (x.0, y.1)]
	}

	private static func mix(_ a: SIMD3<Double>, _ b: SIMD3<Double>, _ amount: Double) -> SIMD3<Double> {
		a + (b - a) * amount
	}
}
