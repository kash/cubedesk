import Foundation

extension SolveStatistics {
	public func dailyCounts(days: Int, now: Date = .now, calendar: Calendar = .current) -> [DayCount] {
		let today = calendar.startOfDay(for: now)
		return (0..<max(days, 0)).reversed().compactMap { daysAgo in
			guard
				let day = calendar.date(byAdding: .day, value: -daysAgo, to: today),
				let nextDay = calendar.date(byAdding: .day, value: 1, to: day)
			else { return nil }
			let start = history.dates.firstIndex(sortedNotBelow: day.timeIntervalSinceReferenceDate)
			let end = history.dates.firstIndex(sortedNotBelow: nextDay.timeIntervalSinceReferenceDate)
			return DayCount(day: day, count: end - start)
		}
	}

	public func streaks(now: Date = .now, calendar: Calendar = .current) -> SolveStreaks {
		var result = SolveStreaks()
		var streak = SolveStreaks.Streak()
		var streakCount = 0
		var nextDay: Date?
		var index = history.firstDatedIndex
		let datedCount = history.count - index

		while let date = history.date(at: index) {
			guard let day = calendar.dateInterval(of: .day, for: min(date, now)) else { break }
			let isToday = now < day.end
			let limit = day.end.timeIntervalSinceReferenceDate
			let end = isToday ? history.count : history.dates[index...].firstIndex(sortedNotBelow: limit)

			if day.start != nextDay {
				streak = SolveStreaks.Streak(firstDay: day.start)
				streakCount += 1
			}
			streak.days += 1
			streak.solveCount += end - index
			streak.lastDay = day.start
			if streak.days >= result.longest.days { result.longest = streak }
			if isToday { result.current = streak }

			result.activeDays += 1
			nextDay = day.end
			index = end
		}

		result.averageSolvesPerStreak = streakCount > 0 ? datedCount / streakCount : nil
		return result
	}
}
