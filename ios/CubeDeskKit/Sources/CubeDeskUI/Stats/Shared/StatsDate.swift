import Foundation

enum StatsDate {
	static func day(_ date: Date) -> String {
		date.formatted(.dateTime.day().month(.abbreviated).year())
	}

	static func weekday(_ date: Date) -> String {
		date.formatted(.dateTime.weekday(.abbreviated).day().month(.abbreviated).year())
	}

	static func moment(_ date: Date) -> String {
		let isThisYear = Calendar.current.isDate(date, equalTo: .now, toGranularity: .year)
		let day = Date.FormatStyle.dateTime.day().month(.abbreviated)
		return date.formatted(isThisYear ? day.hour().minute() : day.year())
	}

	static func edges(from start: Date, to end: Date) -> (start: String, end: String) {
		let calendar = Calendar.current
		let style: Date.FormatStyle =
			if calendar.isDate(start, inSameDayAs: end) {
				.dateTime.hour().minute()
			} else if calendar.isDate(start, equalTo: end, toGranularity: .year) {
				.dateTime.day().month(.abbreviated)
			} else {
				.dateTime.day().month(.abbreviated).year()
			}
		return (start.formatted(style), end.formatted(style))
	}
}
