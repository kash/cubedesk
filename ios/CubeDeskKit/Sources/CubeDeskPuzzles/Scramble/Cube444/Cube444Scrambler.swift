enum Cube444Scrambler {
	private static let groupLimit = 2000
	private static let splitAttempts = 150
	private static let pairingAttempts = 36
	private static let maxGroupDepth = 12
	private static let maxSplitDepth = 13
	private static let maxPairingDepth = 17

	private static let opposite = OppositeCenters()
	private static let split = SplitCenters()
	private static let finish = FinishCenters()
	private static let edges = WingLinks.Distances()
	private static let groupMoves = Cube444Move.successors(Cube444Move.all)
	private static let splitMoves = Cube444Move.successors(Cube444Move.split)
	private static let pairMoves = Cube444Move.successors(Cube444Move.pairing)
	private static let start = Cube444Move.all.count

	private struct Candidate {
		let path: [Int]
		let state: Int
		let estimate: Int
		var links: WingLinks?
	}

	static func generate(using random: inout some RandomNumberGenerator) -> String {
		while true {
			guard let cube = Cube444Position(using: &random) else { continue }
			let groups = groupOpposites(cube)
			let candidates = separateWings(cube, groups: groups)
			if let path = pairWings(candidates), let scramble = cube.finish(path) {
				return scramble
			}
		}
	}

	private static func attempts(
		_ candidates: [Candidate], maxDepth: Int, visit: (Candidate, Int, Int) -> Bool
	) {
		guard let first = candidates.first else { return }
		let limit = (candidates.map { $0.path.count }.max() ?? 0) + maxDepth
		guard first.estimate <= limit else { return }
		for length in first.estimate...limit {
			for candidate in candidates {
				if candidate.estimate > length { break }
				let remaining = length - candidate.path.count
				if remaining <= maxDepth && visit(candidate, remaining, candidate.path.last ?? start) { return }
			}
		}
	}

	private static func groupOpposites(_ cube: Cube444Position) -> [Candidate] {
		let masks = (0..<3).map { OppositeCenters.axisMask(cube.centers, axis: $0) }
		var results: [Candidate] = []
		var path: [Int] = []
		func search(_ mask: Int, remaining: Int, last: Int) -> Bool {
			if opposite.steps(mask) == 0 {
				guard remaining == 0 else { return false }
				let centers = Cube444Move.apply(path, to: cube.centers, part: \.centers)
				let parity = path.reduce(cube.wingParity) { $0 ^ Cube444Move.all[$1].wingParity }
				let state = split.state(centers, wingParity: parity)
				results.append(Candidate(path: path, state: state, estimate: path.count + Int(split.steps[state])))
				return results.count >= groupLimit
			}
			for move in groupMoves[last] {
				let next = opposite.turn(mask, move)
				if opposite.steps(next) >= remaining { continue }
				path.append(move)
				if search(next, remaining: remaining - 1, last: move) { return true }
				path.removeLast()
			}
			return false
		}

		for depth in 0...maxGroupDepth {
			if masks.contains(where: { opposite.steps($0) <= depth && search($0, remaining: depth, last: start) }) {
				break
			}
		}
		return Array(results.sorted { $0.estimate < $1.estimate }.prefix(splitAttempts))
	}

	private static func separateWings(_ cube: Cube444Position, groups: [Candidate]) -> [Candidate] {
		var results: [Candidate] = []
		var path: [Int] = []
		func search(_ state: Int, _ wings: [Int], remaining: Int, last: Int) -> Bool {
			if remaining == 0 {
				guard let match = WingLinks.pair(wings) else { return false }
				let centers = Cube444Move.apply(path, to: cube.centers, part: \.centers)
				let parity = path.reduce(cube.cornerParity) { $0 ^ (Cube444Move.all[$1].turns == 2 ? 0 : 1) }
				let next = finish.state(centers, mismatch: parity ^ match.parity)
				let bound = max(Int(finish.steps[next]), edges.steps(match.links))
				results.append(Candidate(path: path, state: next, estimate: path.count + bound, links: match.links))
				return results.count >= pairingAttempts
			}
			for move in splitMoves[last] {
				let moved = split.turn(state, move)
				if split.steps[moved] >= remaining { continue }
				let next = Cube444Move.all[move].wings.map { wings[$0] }
				path.append(move)
				if search(moved, next, remaining: remaining - 1, last: move) { return true }
				path.removeLast()
			}
			return false
		}

		attempts(groups, maxDepth: maxSplitDepth) { candidate, remaining, last in
			path = candidate.path
			let wings = Cube444Move.apply(path, to: cube.wings, part: \.wings)
			return search(candidate.state, wings, remaining: remaining, last: last)
		}
		return results.sorted { $0.estimate < $1.estimate }
	}

	private static func pairWings(_ candidates: [Candidate]) -> [Int]? {
		var path: [Int] = []
		func search(_ links: WingLinks, _ state: Int, remaining: Int, last: Int) -> Bool {
			if remaining == 0 { return true }
			for move in pairMoves[last] {
				let moved = finish.turn(state, move)
				if finish.steps[moved] >= remaining { continue }
				let next = links.turned(move)
				if edges.steps(next) >= remaining { continue }
				path.append(move)
				if search(next, moved, remaining: remaining - 1, last: move) { return true }
				path.removeLast()
			}
			return false
		}

		var result: [Int]?
		attempts(candidates, maxDepth: maxPairingDepth) { candidate, remaining, last in
			guard let links = candidate.links, search(links, candidate.state, remaining: remaining, last: last) else {
				return false
			}
			result = candidate.path + path
			return true
		}
		return result
	}
}
