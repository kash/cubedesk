import CubeDeskPuzzles
import Foundation
import Testing
@testable import CubeDeskSmartCube

struct SolveTrackerTests {
	@Test func matchesRecordedSolves() throws {
		let runs = try #require(try GoldenFile.load("tracker")["runs"] as? [[[String: Any]]])
		#expect(!runs.isEmpty)
		for (run, steps) in runs.enumerated() {
			var tracker = SmartSolveTracker()
			for (index, step) in steps.enumerated() {
				var outcomes: [SmartSolveTracker.Outcome] = []
				if let notation = step["m"] as? String, let time = step["t"] as? Double {
					let turn = try #require(CubeTurn(notation))
					let completedAt = Date(timeIntervalSince1970: time / 1000)
					outcomes = tracker.apply([SmartTurn(turn, completedAt: completedAt)])
				} else if let facelets = step["c"] as? String {
					let puzzle = try #require(SmartPuzzle(rawValue: string(step["z"])))
					let state = try #require(CubeState(facelets: facelets))
					#expect(tracker.cubeConnected(state: state, puzzle: puzzle) == nil)
					tracker.eventType = puzzle.eventType
				} else {
					tracker.markSolved()
				}
				tracker.scramble = try string(step["n"])

				let context: Comment = "run \(run) step \(index) \(step)"
				#expect(phaseName(tracker) == step["p"] as? String, context)
				#expect(solves(in: outcomes) == solves(in: step["s"]), context)
				if let view = step["v"] as? String {
					#expect(describe(tracker.scrambleProgress) == view, context)
				}
			}
		}
	}

	@Test func undoesExtraTurnsAndRestartsAfterInterruptions() throws {
		let start = Date(timeIntervalSince1970: 0)
		func turns(_ algorithm: String) -> [SmartTurn] {
			(CubeTurn.parse(algorithm) ?? []).map { SmartTurn($0, completedAt: start) }
		}
		var tracker = SmartSolveTracker(scramble: "R U2")
		_ = tracker.apply(turns("R U F"))
		#expect(tracker.scrambleProgress == .undo([CubeTurn(.front, .counterclockwise)]))
		_ = tracker.apply(turns("F' U"))
		#expect(tracker.phase == .ready(since: start))
		tracker.scramble = "F D"
		#expect(tracker.phase == .needsSolve)

		tracker = SmartSolveTracker(scramble: "R")
		_ = tracker.apply(turns("R U"))
		#expect(tracker.cubeConnected(state: tracker.state, puzzle: .cube3x3) == nil)
		#expect(tracker.isSolving)
		let halfway = CubeState.solved.applying([CubeTurn(.left)])
		#expect(tracker.cubeConnected(state: halfway, puzzle: .cube3x3) == nil)
		#expect(tracker.isSolving)
		#expect(solves(in: tracker.apply(turns("L'"))).first?.turnCount == .some(nil))
		#expect(tracker.phase == .scrambling)

		tracker = SmartSolveTracker(scramble: "R", eventType: SmartPuzzle.cube2x2.eventType)
		_ = tracker.apply(turns("R"))
		#expect(tracker.phase == .scrambling)
	}

	private func phaseName(_ tracker: SmartSolveTracker) -> String {
		switch tracker.phase {
		case .needsSolve: "needsSolve"
		case .scrambling: "scrambling"
		case .ready: "ready"
		case .solving: "solving"
		}
	}

	private func describe(_ progress: SmartScrambleProgress) -> String {
		switch progress {
		case .steps(let steps):
			steps
				.map { step in
					switch step.status {
					case .pending: "\(step.turn)p"
					case .done: "\(step.turn)g"
					case .halfDone: "\(step.turn)o"
					}
				}
				.joined(separator: " ")
		case .undo(let turns): turns.map { "\($0)r" }.joined(separator: " ")
		case .solveCube: "Solve cube to proceedr"
		case .ready: "Ready to startg"
		}
	}

	private func solves(in outcomes: [SmartSolveTracker.Outcome]) -> [SmartSolve] {
		outcomes.compactMap { if case .finished(let solve) = $0 { solve } else { nil } }
	}

	private func solves(in value: Any?) -> [SmartSolve] {
		(value as? [[Any]] ?? []).compactMap { values in
			guard
				let scramble = values[0] as? String, let startedAt = values[1] as? Double,
				let endedAt = values[2] as? Double, let inspectionTime = values[4] as? Double,
				let turnCount = values[5] as? Int, let turns = values[6] as? String
			else { return nil }
			let solve = SmartSolve(
				scramble: scramble,
				startedAt: Date(timeIntervalSince1970: startedAt / 1000),
				endedAt: Date(timeIntervalSince1970: endedAt / 1000),
				inspectionTime: inspectionTime,
				turnCount: turnCount,
				encodedTurns: turns
			)
			return solve.rawTime == values[3] as? Double ? solve : nil
		}
	}
}
