import CubeDeskPuzzles
import Foundation

public struct SmartSolveTracker: Sendable {
	public enum Phase: Equatable, Sendable {
		case needsSolve
		case scrambling
		case ready(since: Date)
		case solving(startedAt: Date, inspectionTime: Double)
	}

	public enum Outcome: Equatable, Sendable {
		case started(at: Date, inspectionTime: Double)
		case finished(SmartSolve)
		case cancelled
	}

	public private(set) var phase = Phase.scrambling
	public private(set) var puzzle = SmartPuzzle.cube3x3
	public private(set) var state = CubeState.solved
	public private(set) var turns: [SmartTurn] = []

	public var scramble: String {
		didSet { scrambleChanged(from: oldValue) }
	}

	public var eventType: String
	public var startsWithTurns: Bool

	private var scrambleTokens: [String]
	private var simplified: [CubeTurn] = []
	private var solveScramble = ""
	private var missedTurns = false

	public init(
		scramble: String = "",
		eventType: String = SmartPuzzle.cube3x3.eventType,
		startsWithTurns: Bool = true
	) {
		self.scramble = scramble
		self.eventType = eventType
		self.startsWithTurns = startsWithTurns
		scrambleTokens = Self.tokens(in: scramble)
	}

	public var isPuzzleMismatched: Bool { puzzle.eventType != eventType }

	public var isSolving: Bool {
		if case .solving = phase { true } else { false }
	}

	public var scrambleProgress: SmartScrambleProgress {
		if case .ready = phase { return .ready }
		return SmartScrambleProgress(scramble: scrambleTokens, turns: simplified)
	}

	public mutating func cubeConnected(state: CubeState, puzzle: SmartPuzzle, at date: Date = .now) -> Outcome? {
		guard puzzle != self.puzzle || !puzzle.isSameState(state, self.state) else { return nil }
		let isSamePuzzle = puzzle == self.puzzle
		self.state = state
		self.puzzle = puzzle
		if isSamePuzzle, case .solving(let startedAt, let inspectionTime) = phase {
			missedTurns = true
			return puzzle.isSolved(state) ? finish(startedAt, at: date, inspectionTime: inspectionTime) : nil
		}
		let wasSolving = isSolving
		restartScramble()
		return wasSolving ? .cancelled : nil
	}

	public mutating func apply(_ newTurns: [SmartTurn]) -> [Outcome] {
		newTurns.flatMap { apply($0) }
	}

	public mutating func markSolved() {
		guard !isSolving else { return }
		state = .solved
		clearTurns()
		phase = .scrambling
	}

	public mutating func cancelSolve() {
		guard isSolving else { return }
		restartScramble()
	}

	private mutating func apply(_ turn: SmartTurn) -> [Outcome] {
		var outcomes: [Outcome] = []
		turns.append(turn)
		TurnSequence.append(turn.turn, to: &simplified)

		if startsWithTurns, !isPuzzleMismatched {
			switch phase {
			case .ready(let since):
				let inspectionTime = Self.inspectionTime(from: since, to: turn.completedAt)
				phase = .solving(startedAt: turn.completedAt, inspectionTime: inspectionTime)
				outcomes.append(.started(at: turn.completedAt, inspectionTime: inspectionTime))
			case .scrambling where matchesScramble:
				solveScramble = scramble
				missedTurns = false
				clearTurns()
				phase = .ready(since: turn.completedAt)
			case .needsSolve, .scrambling, .solving:
				break
			}
		}

		state.apply(turn.turn)
		guard puzzle.isSolved(state) else { return outcomes }

		switch phase {
		case .needsSolve, .scrambling:
			clearTurns()
			phase = .scrambling
		case .ready:
			break
		case .solving(let startedAt, let inspectionTime):
			outcomes.append(finish(startedAt, at: turn.completedAt, inspectionTime: inspectionTime))
		}
		return outcomes
	}

	private mutating func finish(_ startedAt: Date, at endedAt: Date, inspectionTime: Double) -> Outcome {
		let solve = SmartSolve(
			scramble: solveScramble,
			startedAt: startedAt,
			endedAt: endedAt,
			inspectionTime: inspectionTime,
			turnCount: missedTurns ? nil : turns.count,
			encodedTurns: missedTurns ? nil : SmartTurnCoding.encode(turns)
		)
		clearTurns()
		phase = .scrambling
		return .finished(solve)
	}

	private var matchesScramble: Bool {
		!simplified.isEmpty && simplified.count == scrambleTokens.count
			&& zip(simplified, scrambleTokens).allSatisfy { $0.notation == $1 }
	}

	private mutating func scrambleChanged(from oldValue: String) {
		guard scramble != oldValue else { return }
		scrambleTokens = Self.tokens(in: scramble)
		if case .ready = phase {
			restartScramble()
		}
	}

	private mutating func restartScramble() {
		clearTurns()
		phase = puzzle.isSolved(state) ? .scrambling : .needsSolve
	}

	private mutating func clearTurns() {
		turns = []
		simplified = []
	}

	private static func tokens(in scramble: String) -> [String] {
		scramble.split(whereSeparator: \.isWhitespace).map(String.init)
	}

	private static func inspectionTime(from start: Date, to end: Date) -> Double {
		let seconds = Double(max(0, end.milliseconds - start.milliseconds)) / 1000
		return (seconds * 100).rounded(.down) / 100
	}
}
