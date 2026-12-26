import CubeDeskCore
import Foundation

struct ActivityYear: Identifiable, Hashable, Sendable {
	struct Month: Identifiable, Hashable, Sendable {
		let start: Date
		let firstWeek: Int
		let activity: DailyActivity

		var id: Date { start }
	}

	let id: Int
	let title: String
	let activity: DailyActivity
	let leadingBlankDays: Int
	let levels: [Int]
	let months: [Month]

	var weekCount: Int { (leadingBlankDays + activity.days.count + 6) / 7 }

	init(id: Int, title: String, days: [DayCount], calendar: Calendar) {
		self.id = id
		self.title = title
		activity = DailyActivity(days)

		var blankDays = 0
		if let first = days.first {
			blankDays = (calendar.component(.weekday, from: first.day) - calendar.firstWeekday + 7) % 7
		}
		leadingBlankDays = blankDays

		let counts = days.map(\.count).filter { $0 > 0 }.sorted()
		let thresholds = counts.isEmpty ? [] : (1...3).map { counts[(counts.count - 1) * $0 / 4] }
		levels = days.map { day in
			day.count == 0 ? 0 : 1 + thresholds.count { day.count > $0 }
		}

		var months: [Month] = []
		var index = 0
		while index < days.count {
			let start = days[index].day
			guard let length = calendar.range(of: .day, in: .month, for: start)?.count else { break }
			let end = min(days.count, index + length - calendar.component(.day, from: start) + 1)
			let activity = DailyActivity(Array(days[index..<end]))
			months.append(Month(start: start, firstWeek: (blankDays + index + 6) / 7, activity: activity))
			index = end
		}
		self.months = months
	}

	static func all(in statistics: SolveStatistics, now: Date, calendar: Calendar) -> [ActivityYear] {
		let isNew = statistics.firstSolveDate.map { now.timeIntervalSince($0) < 180 * 86_400 } ?? true
		guard let start = calendar.date(byAdding: .month, value: isNew ? -6 : -12, to: now) else { return [] }
		let recentDays = calendar.dateComponents([.day], from: start, to: now).day ?? 365
		var years = [
			ActivityYear(
				id: 0,
				title: isNew ? "Last 6 months" : "Last 12 months",
				days: statistics.dailyCounts(days: recentDays, now: now, calendar: calendar),
				calendar: calendar
			),
		]
		let current = calendar.component(.year, from: now)
		let first = statistics.firstSolveDate.map { calendar.component(.year, from: $0) } ?? current
		if first == current { return years }

		for year in stride(from: current, through: max(first, current - 30), by: -1) {
			guard
				let start = calendar.date(from: DateComponents(year: year)),
				let next = calendar.date(from: DateComponents(year: year + 1)),
				let end = calendar.date(byAdding: .day, value: -1, to: next),
				let dayCount = calendar.dateComponents([.day], from: start, to: next).day
			else { continue }
			if statistics.solveCount(since: start) == statistics.solveCount(since: next) { continue }
			let days = statistics.dailyCounts(days: dayCount, now: end, calendar: calendar)
			if days.contains(where: { $0.count > 0 }) {
				years.append(ActivityYear(id: year, title: String(year), days: days, calendar: calendar))
			}
		}
		return years
	}
}
