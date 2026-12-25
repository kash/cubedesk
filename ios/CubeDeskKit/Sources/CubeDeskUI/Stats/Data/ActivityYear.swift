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

		months = days.indices
			.filter { $0 == 0 || calendar.component(.day, from: days[$0].day) == 1 }
			.map { index in
				let month = calendar.component(.month, from: days[index].day)
				let monthDays = days[index...].prefix { calendar.component(.month, from: $0.day) == month }
				return Month(
					start: days[index].day,
					firstWeek: (blankDays + index + 6) / 7,
					activity: DailyActivity(Array(monthDays))
				)
			}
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
			let days = statistics.dailyCounts(days: dayCount, now: end, calendar: calendar)
			if days.contains(where: { $0.count > 0 }) {
				years.append(ActivityYear(id: year, title: String(year), days: days, calendar: calendar))
			}
		}
		return years
	}
}
