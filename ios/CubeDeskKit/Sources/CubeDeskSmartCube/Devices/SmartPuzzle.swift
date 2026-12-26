import CubeDeskPuzzles

public enum SmartPuzzle: String, CaseIterable, Hashable, Sendable {
	case cube3x3 = "333"
	case cube2x2 = "222"

	private static let cornerOffsets = [0, 2, 6, 8]

	public var eventType: String { rawValue }

	public func isSolved(_ state: CubeState) -> Bool {
		switch self {
		case .cube3x3:
			return state.isSolved
		case .cube2x2:
			let faces = state.faces
			return stride(from: 0, to: 54, by: 9).allSatisfy { start in
				Self.cornerOffsets.allSatisfy { faces[start + $0] == faces[start] }
			}
		}
	}

	func isSameState(_ first: CubeState, _ second: CubeState) -> Bool {
		switch self {
		case .cube3x3:
			first == second
		case .cube2x2:
			first.cornerPermutation == second.cornerPermutation
				&& first.cornerOrientation == second.cornerOrientation
		}
	}
}
