import CubeDeskCore
import CubeDeskData
import CubeDeskPuzzles
import CubeDeskSmartCube

struct RecordedSolve: Sendable {
	struct Step: Identifiable, Sendable {
		let id: String
		let name: String
		let start: Double
		let firstTurn: Double
		let end: Double
	}

	let size: Int
	let turns: [CubeTurn]
	let times: [Double]
	private let start: CubeState

	init?(eventType: String, encodedTurns: String) {
		guard let recorded = SmartTurnCoding.decode(encodedTurns), let first = recorded.first else { return nil }
		let turns = recorded.compactMap { CubeTurn($0.turn) }
		guard turns.count == recorded.count else { return nil }
		size = eventType.hasPrefix("222") ? 2 : 3
		self.turns = turns
		times = recorded.map { Double($0.completedAtMilliseconds - first.completedAtMilliseconds) / 1000 }
		start = CubeState.solved.applying(turns.reversed().map(\.inverse))
	}

	var duration: Double { times.last ?? 0 }

	var solution: String {
		TurnSequence.simplify(turns).map(\.notation).joined(separator: " ")
	}

	func turnCount(at time: Double) -> Int {
		times.firstIndex { $0 > time } ?? times.count
	}

	func facelets(after count: Int) -> String {
		let facelets = Array(start.applying(turns.prefix(count)).facelets)
		if size == 3 { return String(facelets) }
		return String(stride(from: 0, to: 54, by: 9).flatMap { face in [0, 2, 6, 8].map { facelets[face + $0] } })
	}

	func steps(_ breakdown: SolveStepBreakdown) -> [Step] {
		steps(breakdown.steps) ?? steps(breakdown.groups.map(\.step)) ?? []
	}

	private func steps(_ steps: [SolveStep]) -> [Step]? {
		guard steps.reduce(0, { $0 + $1.turnCount }) == turns.count else { return nil }
		var next = 0
		return steps.filter { $0.turnCount > 0 }.map { step in
			defer { next += step.turnCount }
			return Step(
				id: step.id, name: step.name, start: next > 0 ? times[next - 1] : 0, firstTurn: times[next],
				end: times[next + step.turnCount - 1]
			)
		}
	}
}
