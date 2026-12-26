import CubeDeskCore
import Foundation

struct GrowthData: Sendable {
	struct Moment: Sendable {
		let date: Date
		let solveCount: Int
	}

	private static let maximumMoments = 120

	let moments: [Moment]
	let shape: LineVector

	init?(_ statistics: SolveStatistics, now: Date) {
		guard let start = statistics.firstSolveDate, now.timeIntervalSince(start) > 3600, statistics.solveCount > 1
		else { return nil }
		let total = statistics.solveCount
		let step = now.timeIntervalSince(start) / Double(Self.maximumMoments - 1)
		moments = (0..<Self.maximumMoments).map { index in
			let isLast = index == Self.maximumMoments - 1
			let date = isLast ? now : start.addingTimeInterval(step * Double(index))
			return Moment(date: date, solveCount: isLast ? total : total - statistics.solveCount(since: date))
		}
		shape = LineVector(points: moments.enumerated().map { index, moment in
			CGPoint(
				x: Double(index) / Double(Self.maximumMoments - 1), y: Double(moment.solveCount) / Double(total)
			)
		})
	}
}
