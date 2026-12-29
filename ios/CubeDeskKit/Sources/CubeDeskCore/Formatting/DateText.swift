import Foundation

public enum DateText {
	private static let minute = 60.0
	private static let hour = 3600.0
	private static let day = 86400.0

	public static func relative(_ date: Date, to now: Date = .now, calendar: Calendar = .current) -> String {
		let elapsed = now.timeIntervalSince(date)
		let phrase = phrase(from: date, to: now, calendar: calendar)
		return elapsed < 0 ? "in \(phrase)" : "\(phrase) ago"
	}

	public static func short(_ date: Date) -> String {
		date.formatted(.dateTime.month(.twoDigits).day(.twoDigits).year(.twoDigits))
	}

	public static func monthDay(_ date: Date) -> String {
		date.formatted(.dateTime.month(.defaultDigits).day())
	}

	public static func numeric(_ date: Date) -> String {
		date.formatted(date: .numeric, time: .omitted)
	}

	public static func full(_ date: Date) -> String {
		date.formatted(date: .long, time: .shortened)
	}

	private static func phrase(from date: Date, to now: Date, calendar: Calendar) -> String {
		let elapsed = abs(now.timeIntervalSince(date))
		let seconds = elapsed.rounded()
		if seconds <= 44 { return "a few seconds" }
		if seconds <= 89 { return "a minute" }

		let minutes = Int((elapsed / minute).rounded())
		if minutes <= 44 { return minutes <= 1 ? "a minute" : "\(minutes) minutes" }
		if minutes <= 89 { return "an hour" }

		let hours = Int((elapsed / hour).rounded())
		if hours <= 21 { return hours <= 1 ? "an hour" : "\(hours) hours" }
		if hours <= 35 { return "a day" }

		let zoneShift = Double(
			calendar.timeZone.secondsFromGMT(for: now) - calendar.timeZone.secondsFromGMT(for: date)
		)
		let days = Int((abs(now.timeIntervalSince(date) + zoneShift) / day).rounded())
		if days <= 25 { return days <= 1 ? "a day" : "\(days) days" }
		if days <= 45 { return "a month" }

		let monthsApart = abs(monthsBetween(date, now, calendar: calendar))
		let months = Int(monthsApart.rounded())
		if months <= 10 { return months <= 1 ? "a month" : "\(months) months" }
		if months <= 17 { return "a year" }

		let years = Int((monthsApart / 12).rounded())
		return years <= 1 ? "a year" : "\(years) years"
	}

	private static func monthsBetween(_ first: Date, _ second: Date, calendar: Calendar) -> Double {
		let start = calendar.dateComponents([.year, .month, .day], from: first)
		let end = calendar.dateComponents([.year, .month, .day], from: second)
		guard
			let startYear = start.year, let startMonth = start.month, let startDay = start.day,
			let endYear = end.year, let endMonth = end.month, let endDay = end.day
		else { return 0 }
		if startDay < endDay { return -monthsBetween(second, first, calendar: calendar) }

		let wholeMonths = (endYear - startYear) * 12 + endMonth - startMonth
		guard let anchor = calendar.date(byAdding: .month, value: wholeMonths, to: first) else { return 0 }
		let isBeforeAnchor = second < anchor
		let otherOffset = wholeMonths + (isBeforeAnchor ? -1 : 1)
		guard let other = calendar.date(byAdding: .month, value: otherOffset, to: first) else { return 0 }
		let monthLength = abs(other.timeIntervalSince(anchor))
		return Double(wholeMonths) + second.timeIntervalSince(anchor) / monthLength
	}
}
