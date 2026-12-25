import CubeDeskCore
import CubeDeskData
import Foundation

struct SolveRowStyle: Equatable {
	var decimals: Int
	var font: TimerFont
	var eventNames: [String: String]
	var sessionNames: [String: String]
	var records: Set<String>
	var isGroupedByDay = true

	@MainActor
	init(library: Library, settings: SettingsStore, query: SolveQuery, records: PersonalRecords) {
		decimals = settings.timerDecimalPoints
		font = TimerFont(family: settings.device.timerFont)
		eventNames = query.eventType == nil
			? Dictionary(settings.eventTypes.map { ($0.id, $0.name) }) { first, _ in first } : [:]
		sessionNames = query.sessionID == nil
			? Dictionary(library.sessions.map { ($0.id, $0.name) }) { first, _ in first } : [:]
		self.records = records.solveIDs
		isGroupedByDay = query.order.isByDate
	}

	var showsDetails: Bool { !eventNames.isEmpty || !sessionNames.isEmpty }

	func time(_ solve: Solve) -> String {
		TimeFormat.string(solve.time, decimals: decimals)
	}

	func details(_ solve: Solve) -> String {
		[
			eventNames.isEmpty ? nil : eventNames[solve.eventType] ?? "Deleted event",
			solve.sessionID.flatMap { sessionNames[$0] },
		]
		.compactMap(\.self)
		.joined(separator: " · ")
	}

	func date(_ solve: Solve, now: Date = .now) -> String {
		guard let date = solve.startedAt else { return "" }
		if isGroupedByDay, !Calendar.current.isDate(date, inSameDayAs: now) {
			return date.formatted(date: .omitted, time: .shortened)
		}
		return DateText.relative(date, to: now)
	}
}
