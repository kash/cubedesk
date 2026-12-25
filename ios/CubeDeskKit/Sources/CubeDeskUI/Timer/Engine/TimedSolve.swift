import CubeDeskCore
import Foundation

struct TimedSolve: Equatable, Sendable {
	let time: Double
	let startedAt: Date
	let endedAt: Date
	let penalty: Solve.Penalty
}
