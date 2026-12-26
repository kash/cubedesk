import CubeDeskCore

enum InspectionStage: Equatable, Sendable {
	case counting(Int)
	case plusTwo
	case dnf

	static let penaltyWindow = 2

	init(elapsed: Int, limit: Int) {
		if elapsed < limit {
			self = .counting(limit - elapsed)
		} else {
			self = elapsed < limit + Self.penaltyWindow ? .plusTwo : .dnf
		}
	}

	var penalty: Solve.Penalty {
		switch self {
		case .counting: .none
		case .plusTwo: .plusTwo
		case .dnf: .dnf
		}
	}

	var text: String {
		switch self {
		case .counting(let seconds): "\(seconds)"
		case .plusTwo: "+2"
		case .dnf: "DNF"
		}
	}
}
