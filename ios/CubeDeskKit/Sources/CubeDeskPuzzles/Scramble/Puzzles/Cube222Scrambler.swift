enum Cube222Scrambler {
	private static let search: ShortSearch = {
		let turns = [CubeFace.up, .right, .front].map { CubeState.solved.applying([CubeTurn($0)]) }
		let pieces = ShortSearch.Orbit(solved: CubeState.solved.cornerPermutation, faces: 3, order: 4) { state, face in
			state[turns[face].cornerPermutation]
		}
		let twists = ShortSearch.Orbit(solved: CubeState.solved.cornerOrientation, faces: 3, order: 4) { state, face in
			let turn = turns[face]
			return (state[turn.cornerPermutation] &+ turn.cornerOrientation) % 3
		}
		return ShortSearch(faces: ["U", "R", "F"], first: pieces, second: twists, minimum: 4)
	}()

	static func generate(using random: inout some RandomNumberGenerator) -> String {
		search.generate(using: &random) { face, previous in
			let regrip = (face == "F" && previous == "R") || (face == "R" && previous == "F")
			return (face == "F" ? 1 : 0) + (regrip ? 1 : 0)
		}
	}
}
