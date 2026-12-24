public enum CubeFace: Int, CaseIterable, Hashable, Sendable {
	case up, right, front, down, left, back

	public var letter: Character {
		switch self {
		case .up: "U"
		case .right: "R"
		case .front: "F"
		case .down: "D"
		case .left: "L"
		case .back: "B"
		}
	}

	public init?(letter: Character) {
		switch letter {
		case "U": self = .up
		case "R": self = .right
		case "F": self = .front
		case "D": self = .down
		case "L": self = .left
		case "B": self = .back
		default: return nil
		}
	}
}
