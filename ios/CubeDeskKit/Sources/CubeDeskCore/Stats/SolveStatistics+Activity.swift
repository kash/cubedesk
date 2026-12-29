import Foundation

extension SolveStatistics {
	public func dailyCounts(days: Int, now: Date = .now, calendar: Calendar = .current) -> [DayCount] {
		let today = calendar.startOfDay(for: now)
		let starts = (1 - max(days, 0)...1).compactMap { calendar.date(byAdding: .day, value: $0, to: today) }
		let index = { (date: Date) in history.dates.firstIndex(sortedNotBelow: date.timeIntervalSinceReferenceDate) }
		return zip(starts, starts.dropFirst()).map { day, next in
			let isFullDay = next.timeIntervalSince(day) == 86_400
			let end = isFullDay ? next : calendar.date(byAdding: .day, value: 1, to: day) ?? next
			return DayCount(day: day, count: index(end) - index(day))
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
