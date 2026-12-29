import CubeDeskCore
import Foundation

struct PersonalRecord: Identifiable, Hashable, Sendable {
	let solveID: String
	let time: Double
	let date: Date?
	let improvement: Double?

	var id: String { solveID }

	static func history(in statistics: SolveStatistics) -> [PersonalRecord] {
		let records = statistics.singleRecords
		return records.indices.reversed().compactMap { index in
			let record = records[index]
			return statistics.solve(number: record.solveNumber).map { solve in
				PersonalRecord(
					solveID: solve.id, time: record.time, date: record.date,
					improvement: index > 0 ? records[index - 1].time - record.time : nil
				)
			}
		}
	}
}
