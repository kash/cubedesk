import CubeDeskCore
import Foundation

extension Library {
	private static let bulkLimit = 5000

	@discardableResult
	public func save(_ solve: Solve) -> Solve {
		var solve = solve
		if solve.trainerName?.isEmpty == false || solve.trainingSessionID?.isEmpty == false {
			solve.sessionID = nil
		} else {
			solve.sessionID = solve.sessionID.flatMap { session(id: $0)?.id } ?? ensureCurrentSession().id
		}
		solve.eventType = resolved(solve.eventType)
		solve.smartDeviceID = solve.smartDeviceID.map { resolved($0) }
		solve.penalty = solve.penalty
		let payload = SolvePayload(solve)
		perform(.createSolve(payload))
		return payload.solve
	}

	public func setPenalty(_ penalty: Solve.Penalty, forSolve id: String) {
		updateSolve(id) { $0.penalty = penalty }
	}

	public func setNotes(_ notes: String, forSolve id: String) {
		updateSolve(id) { $0.notes = notes }
	}

	public func updateSolve(_ id: String, _ change: (inout Solve) -> Void) {
		guard let old = solve(id: id) else { return }
		var new = old
		change(&new)
		new.setFlags(dnf: new.dnf, plusTwo: new.plusTwo)
		let patch = SolvePatch(from: old, to: new)
		if !patch.isEmpty { perform(.updateSolve(id: id, patch: patch)) }
	}

	public func deleteSolve(_ id: String) {
		perform(.deleteSolve(id: id))
	}

	public func moveSolves(_ ids: [String], toSession sessionID: String) {
		let sessionID = resolved(sessionID)
		inBatches(ids) { .moveSolves(ids: $0, sessionID: sessionID) }
	}

	public func changeEvent(ofSolves ids: [String], to eventType: String) {
		inBatches(ids) { .changeEvent(ids: $0, eventType: eventType) }
	}

	public func setPenalty(_ penalty: Solve.Penalty, forSolves ids: [String]) {
		inBatches(ids) { .setPenalty(ids: $0, penalty: penalty) }
	}

	public func deleteSolves(_ ids: [String]) {
		inBatches(ids) { .deleteSolves(ids: $0) }
	}

	private func inBatches(_ ids: [String], _ operation: ([String]) -> Operation) {
		let isLarge = ids.count > Self.largeChange
		for start in stride(from: 0, to: ids.count, by: Self.bulkLimit) {
			perform(operation(Array(ids[start..<min(start + Self.bulkLimit, ids.count)])), inMemory: !isLarge)
		}
		if isLarge { reload() }
	}
}
