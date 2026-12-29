import CubeDeskPuzzles

public enum SmartScrambleProgress: Equatable, Sendable {
	public enum Status: Equatable, Sendable {
		case pending, done, halfDone
	}

	public struct Step: Equatable, Sendable {
		public let turn: String
		public let status: Status

		public init(turn: String, status: Status) {
			self.turn = turn
			self.status = status
		}
	}

	case steps([Step])
	case undo([CubeTurn])
	case solveCube
	case ready

	private static let maximumWrongTurns = 7

	init(scramble: [String], turns: [CubeTurn]) {
		var steps: [Step] = []
		var wrong: [CubeTurn] = []
		var isHalfDone = false

		for (index, expected) in scramble.enumerated() {
			guard index < turns.count else {
				steps.append(Step(turn: expected, status: .pending))
				continue
			}
			let turn = turns[index]
			if wrong.isEmpty, !isHalfDone, turn.notation == expected {
				steps.append(Step(turn: expected, status: .done))
			} else if wrong.isEmpty, !isHalfDone, expected == "\(turn.face.letter)2" {
				isHalfDone = true
				steps.append(Step(turn: expected, status: .halfDone))
			} else {
				wrong.append(turn)
			}
		}
		let extra = turns.dropFirst(scramble.count)

		if wrong.isEmpty, extra.isEmpty {
			self = .steps(steps)
		} else if wrong.count + extra.count > Self.maximumWrongTurns {
			self = .solveCube
		} else {
			self = .undo(TurnSequence.undo(wrong + extra))
		}
	}
}
