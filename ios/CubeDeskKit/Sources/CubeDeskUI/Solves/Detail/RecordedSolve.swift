import CubeDeskPuzzles
import CubeDeskSmartCube

struct RecordedSolve: Sendable {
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

	var eventType: String { size == 2 ? "222" : "333" }

	func moves(after count: Int) -> String {
		(turns.reversed().map(\.inverse) + turns.prefix(count)).map(\.notation).joined(separator: " ")
	}

	func turnCount(at time: Double) -> Int {
		times.firstIndex { $0 > time } ?? times.count
	}

	func facelets(after count: Int) -> String {
		let facelets = Array(start.applying(turns.prefix(count)).facelets)
		if size == 3 { return String(facelets) }
		return String(stride(from: 0, to: 54, by: 9).flatMap { face in [0, 2, 6, 8].map { facelets[face + $0] } })
	}
}
