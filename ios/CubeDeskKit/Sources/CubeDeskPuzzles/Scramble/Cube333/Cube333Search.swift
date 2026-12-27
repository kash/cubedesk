struct Cube333Search {
	private static let maxLength = 21
	private static let maxFinish = 12
	private static let targetLength = 19
	private static let budget = 60_000
	private static let start = 6

	private struct Frame {
		let cube: Cube333Position
		let rotation: Int
		let inverse: Bool
		let firstAxis: Int?
		let lastAxis: Int?
		let twist: Int
		let flip: Int
		let slice: Int
		let lower: Int

		init(_ cube: Cube333Position, rotation: Int, inverse: Bool, restrictedAxis: Int?) {
			self.cube = cube
			self.rotation = rotation
			self.inverse = inverse
			let blocked = restrictedAxis.map { ($0 + rotation) % 3 }
			firstAxis = inverse ? nil : blocked
			lastAxis = inverse ? blocked : nil
			(twist, flip, slice) = Cube333Tables.shared.coordinates(cube)
			lower = Cube333Tables.shared.orientations.lowerBound(twist, flip, slice)
		}
	}

	private let tables = Cube333Tables.shared
	private var nodes = 0
	private var best: [Int]?
	private var path: [Int] = []

	static func solve(_ position: Cube333Position, restrictedAxis: Int? = nil) -> [Int]? {
		if position == .solved { return [] }
		var frames: [Frame] = []
		var cube = position
		for rotation in 0..<3 {
			frames.append(Frame(cube, rotation: rotation, inverse: false, restrictedAxis: restrictedAxis))
			frames.append(Frame(cube.inverse, rotation: rotation, inverse: true, restrictedAxis: restrictedAxis))
			if rotation < 2 { cube = cube.rotated }
		}
		var search = Self()
		for depth in 0...maxLength {
			for frame in frames where depth >= frame.lower {
				if search.orient(frame, frame.twist, frame.flip, frame.slice, left: depth, last: start) {
					return search.best
				}
			}
		}
		return search.best
	}

	private mutating func orient(_ frame: Frame, _ twist: Int, _ flip: Int, _ slice: Int, left: Int, last: Int) -> Bool {
		nodes += 1
		if best != nil && nodes >= Self.budget { return true }
		if left == 0 { return solvePermutations(frame, last: last) }
		let phase = tables.orientations
		let count = phase.turns.count
		for move in phase.successors[last] {
			if last == Self.start && move / 3 % 3 == frame.firstAxis { continue }
			let s = Int(phase.slice[slice * count + move])
			let t = Int(phase.corners[twist * count + move])
			if phase.cornerDepth[t * phase.width + s] >= left { continue }
			let f = Int(phase.edges[flip * count + move])
			if phase.edgeDepth[f * phase.width + s] >= left { continue }
			if left == 1 && path.count >= Self.maxLength - Self.maxFinish && Cube333Tables.finishTurns.contains(move) {
				continue
			}
			path.append(move)
			if orient(frame, t, f, s, left: left - 1, last: move / 3) { return true }
			path.removeLast()
		}
		return false
	}

	private func order(_ pieces: [Int], range: Range<Int>, corners: Bool) -> Int {
		let result = range.map { index in
			var source = index
			for id in path.reversed() {
				let move = Cube333Position.moves[id]
				source = corners ? move.corners.order[source] : move.edges.order[source]
			}
			return pieces[source] - range.lowerBound
		}
		return Combinatorics.rank(of: result)
	}

	private mutating func solvePermutations(_ frame: Frame, last: Int) -> Bool {
		let limit = min(Self.maxFinish, (best.map { $0.count - 1 } ?? Self.maxLength) - path.count)
		let corners = order(frame.cube.corners.order, range: 0..<8, corners: true)
		let middle = order(frame.cube.edges.order, range: 8..<12, corners: false)
		let phase = tables.permutations
		if phase.cornerDepth[corners * phase.width + middle] > limit { return false }
		let edges = order(frame.cube.edges.order, range: 0..<8, corners: false)
		let lower = phase.lowerBound(corners, edges, middle)
		guard lower <= limit else { return false }

		for depth in lower...limit {
			guard finish(frame, corners, edges, middle, left: depth, last: last) else { continue }
			var result = path.map { move in
				let face = move / 3
				let original = face - face % 3 + (face + 3 - frame.rotation) % 3
				return original * 3 + (frame.inverse ? 2 - move % 3 : move % 3)
			}
			if frame.inverse { result.reverse() }
			best = result
			path.removeLast(depth)
			return result.count <= Self.targetLength || nodes >= Self.budget
		}
		return false
	}

	private mutating func finish(_ frame: Frame, _ corners: Int, _ edges: Int, _ middle: Int, left: Int, last: Int) -> Bool {
		nodes += 1
		if left == 0 {
			return corners == 0 && edges == 0 && middle == 0 && last % 3 != frame.lastAxis
		}
		let phase = tables.permutations
		let count = phase.turns.count
		for i in phase.successors[last] {
			let move = phase.turns[i]
			if last == Self.start && move / 3 % 3 == frame.firstAxis { continue }
			let c = Int(phase.corners[corners * count + i])
			let m = Int(phase.slice[middle * count + i])
			if phase.cornerDepth[c * phase.width + m] >= left { continue }
			let e = Int(phase.edges[edges * count + i])
			if phase.edgeDepth[e * phase.width + m] >= left { continue }
			path.append(move)
			if finish(frame, c, e, m, left: left - 1, last: move / 3) { return true }
			path.removeLast()
		}
		return false
	}
}
