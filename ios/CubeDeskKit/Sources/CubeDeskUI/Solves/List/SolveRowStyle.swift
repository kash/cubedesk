import CubeDeskCore
import CubeDeskData
import Foundation

struct SolveRowStyle: Equatable {
	var decimals: Int
	var eventNames: [String: String]
	var scrambleTypes: [String: String]
	var sessionNames: [String: String]
	var records: Set<String>

	@MainActor
	init(library: Library, settings: SettingsStore, query: SolveQuery, records: PersonalRecords) {
		let events = settings.eventTypes
		decimals = settings.timerDecimalPoints
		eventNames = Dictionary(events.map { ($0.id, $0.name) }) { first, _ in first }
		scrambleTypes = Dictionary(events.map { ($0.id, $0.scramble) }) { first, _ in first }
		sessionNames = query.sessionID == nil
			? Dictionary(library.sessions.map { ($0.id, $0.name) }) { first, _ in first } : [:]
		self.records = records.solveIDs
	}

	func time(_ solve: Solve) -> String {
		TimeFormat.string(solve.time, decimals: decimals)
	}

	func rawTime(_ solve: Solve) -> String {
		TimeFormat.string(solve.rawTime, decimals: decimals)
	}

	func event(_ solve: Solve) -> String {
		eventNames[solve.eventType] ?? "Deleted event"
	}

	func details(_ solve: Solve, showsEvent: Bool, showsDate: Bool) -> String {
		[
			showsEvent ? event(solve) : nil,
			solve.startedAt.map { showsDate ? DayText.title($0) : DayText.time($0) },
		]
		.compactMap(\.self)
		.joined(separator: ", ")
	}

	func description(_ solve: Solve) -> String {
		[
			solve.startedAt.map(DateText.full),
			event(solve),
			solve.sessionID.flatMap { sessionNames[$0] },
			solve.isSmartCube ? "Smart cube" : nil,
		]
		.compactMap(\.self)
		.joined(separator: "\n")
	}
}
