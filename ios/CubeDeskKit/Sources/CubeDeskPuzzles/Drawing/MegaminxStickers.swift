// Ported from MegaminxPuzzle in TNoodle (https://github.com/thewca/tnoodle-lib), GPL-3.0.
struct MegaminxStickers {
	static let stickersPerFace = 11
	private static let ringLength = 10

	private(set) var faces: [[Int]]

	init() {
		faces = (0..<12).map { Array(repeating: $0, count: Self.stickersPerFace) }
	}

	mutating func apply(_ token: Substring) -> Bool {
		switch token {
		case "U": turnTop(1)
		case "U2": turnTop(2)
		case "U2'": turnTop(3)
		case "U'": turnTop(4)
		case "R+": turnRight(1)
		case "R++": turnRight(2)
		case "R--": turnRight(3)
		case "R-": turnRight(4)
		case "D+": turnBottom(1)
		case "D++": turnBottom(2)
		case "D--": turnBottom(3)
		case "D-": turnBottom(4)
		default: return false
		}
		return true
	}

	private mutating func turnTop(_ turns: Int) {
		for _ in 0..<turns {
			cycle([(1, 6), (5, 4), (4, 2), (3, 0), (2, 8)], length: 3)
			rotateFace(0)
		}
	}

	private mutating func turnRight(_ turns: Int) {
		for _ in 0..<turns {
			cycle([(0, 1), (4, 3), (11, 1), (10, 1), (1, 1)], length: 7)
			cycleCenters([0, 4, 11, 10, 1])
			cycle([(2, 0), (3, 0), (7, 0), (6, 8), (9, 8)], length: Self.ringLength)
			cycleCenters([2, 3, 7, 6, 9])
			rotateFace(8)
		}
	}

	private mutating func turnBottom(_ turns: Int) {
		for _ in 0..<turns {
			cycle([(1, 9), (2, 1), (3, 3), (4, 5), (5, 7)], length: 7)
			cycleCenters([1, 2, 3, 4, 5])
			cycle([(11, 0), (10, 8), (9, 6), (8, 4), (7, 2)], length: Self.ringLength)
			cycleCenters([11, 10, 9, 8, 7])
			rotateFace(6)
		}
	}

	private mutating func cycle(_ strips: [(face: Int, start: Int)], length: Int) {
		let previous = faces
		for (index, strip) in strips.enumerated() {
			let source = strips[(index + 1) % strips.count]
			for offset in 0..<length {
				faces[strip.face][(strip.start + offset) % Self.ringLength] =
					previous[source.face][(source.start + offset) % Self.ringLength]
			}
		}
	}

	private mutating func cycleCenters(_ cycle: [Int]) {
		let centers = cycle.map { faces[$0][Self.ringLength] }
		for (index, face) in cycle.enumerated() {
			faces[face][Self.ringLength] = centers[(index + 1) % cycle.count]
		}
	}

	private mutating func rotateFace(_ face: Int) {
		let previous = faces[face]
		for index in 0..<Self.ringLength {
			faces[face][index] = previous[(index + 8) % Self.ringLength]
		}
	}
}
