import CubeDeskCore
import Foundation

struct SolvePayload: Codable, Hashable, Sendable {
	var id: String
	var time: Double
	var raw_time: Double
	var event_type: String
	var scramble: String
	var session_id: String?
	var match_id: String?
	var game_session_id: String?
	var trainer_name: String?
	var training_session_id: String?
	var started_at: Int64
	var ended_at: Int64
	var dnf: Bool
	var plus_two: Bool
	var notes: String?
	var inspection_time: Double?
	var is_smart_cube: Bool
	var smart_device_id: String?
	var smart_turn_count: Int?
	var smart_turns: String?

	init(_ solve: Solve) {
		let endedAt = solve.endedAt ?? solve.startedAt ?? .now
		id = solve.id
		time = solve.time
		raw_time = solve.rawTime
		event_type = solve.eventType
		scramble = solve.scramble
		session_id = solve.sessionID
		trainer_name = solve.trainerName
		training_session_id = solve.trainingSessionID
		started_at = (solve.startedAt ?? endedAt).milliseconds
		ended_at = endedAt.milliseconds
		dnf = solve.dnf
		plus_two = solve.plusTwo
		notes = solve.notes
		inspection_time = solve.inspectionTime == 0 ? nil : solve.inspectionTime
		is_smart_cube = solve.isSmartCube
		smart_device_id = solve.smartDeviceID
		smart_turn_count = solve.smartTurnCount
		smart_turns = solve.smartTurns
	}

	var solve: Solve {
		Solve(
			id: id,
			rawTime: raw_time,
			eventType: event_type,
			scramble: scramble,
			sessionID: session_id,
			startedAt: Date(milliseconds: started_at),
			endedAt: Date(milliseconds: ended_at),
			createdAt: Date(milliseconds: ended_at),
			dnf: dnf,
			plusTwo: plus_two,
			fromTimer: session_id != nil,
			isSmartCube: is_smart_cube,
			trainerName: trainer_name,
			trainingSessionID: training_session_id,
			notes: notes,
			inspectionTime: inspection_time,
			smartDeviceID: smart_device_id,
			smartTurnCount: smart_turn_count,
			smartTurns: smart_turns
		)
	}

	mutating func apply(_ patch: SolvePatch) {
		time = patch.time ?? time
		raw_time = patch.raw_time ?? raw_time
		event_type = patch.event_type ?? event_type
		scramble = patch.scramble ?? scramble
		session_id = patch.session_id ?? session_id
		dnf = patch.dnf ?? dnf
		plus_two = patch.plus_two ?? plus_two
		notes = patch.notes ?? notes
	}
}

struct SolvePatch: Codable, Hashable, Sendable {
	var time: Double?
	var raw_time: Double?
	var event_type: String?
	var scramble: String?
	var session_id: String?
	var dnf: Bool?
	var plus_two: Bool?
	var notes: String?

	init(from old: Solve, to new: Solve) {
		time = new.time == old.time ? nil : new.time
		raw_time = new.rawTime == old.rawTime ? nil : new.rawTime
		event_type = new.eventType == old.eventType ? nil : new.eventType
		scramble = new.scramble == old.scramble ? nil : new.scramble
		session_id = new.sessionID == old.sessionID ? nil : new.sessionID
		dnf = new.dnf == old.dnf ? nil : new.dnf
		plus_two = new.plusTwo == old.plusTwo ? nil : new.plusTwo
		notes = new.notes == old.notes ? nil : new.notes ?? ""
	}

	var isEmpty: Bool {
		time == nil && raw_time == nil && event_type == nil && scramble == nil && session_id == nil
			&& dnf == nil && plus_two == nil && notes == nil
	}

	mutating func merge(_ newer: SolvePatch) {
		time = newer.time ?? time
		raw_time = newer.raw_time ?? raw_time
		event_type = newer.event_type ?? event_type
		scramble = newer.scramble ?? scramble
		session_id = newer.session_id ?? session_id
		dnf = newer.dnf ?? dnf
		plus_two = newer.plus_two ?? plus_two
		notes = newer.notes ?? notes
	}

	func applied(to solve: Solve) -> Solve {
		var solve = solve
		if let raw_time { solve.rawTime = raw_time }
		if let event_type { solve.eventType = event_type }
		if let scramble { solve.scramble = scramble }
		if let session_id { solve.sessionID = session_id }
		if let notes { solve.notes = notes }
		if dnf != nil || plus_two != nil || raw_time != nil {
			solve.setFlags(dnf: dnf ?? solve.dnf, plusTwo: plus_two ?? solve.plusTwo)
		}
		return solve
	}
}
