import Foundation

enum DayText {
	static func title(_ day: Date) -> String {
		let calendar = Calendar.current
		if calendar.isDateInToday(day) { return "Today" }
		if calendar.isDateInYesterday(day) { return "Yesterday" }
		let style = Date.FormatStyle.dateTime.month(.abbreviated).day()
		return calendar.isDate(day, equalTo: .now, toGranularity: .year)
			? day.formatted(style.weekday(.abbreviated)) : day.formatted(style.year())
	}

	static func time(_ date: Date) -> String {
		date.formatted(date: .omitted, time: .shortened)
	}
}
