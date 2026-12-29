import CubeDeskCore
import CubeDeskData
import CubeDeskPuzzles
import SwiftUI

@MainActor @Observable
final class RankedSession: Identifiable {
	enum Lobby {
		case joining
		case searching(since: Date)
		case cooldown(until: Date)
		case found(String, until: Date, ready: Bool)
		case starting
		case ended(String)
	}

	private(set) var lobby = Lobby.joining
	private(set) var match: RankedMatch?
	private(set) var scramble = ""
	private(set) var reconnecting = false
	private(set) var leaving = false
	private(set) var pending: Solve?
	private(set) var error: String?
	private(set) var warning: (start: Bool, deadline: Date)?
	private(set) var closed = false
	var confirmsExit = false
	let touches: TouchRouter
	private let connection: RankedConnection
	private var requestID = ""
	private var lobbyID: String?
	private var code: String?
	private var round: Int?
	@ObservationIgnored private var timeout: Task<Void, Never>?
	@ObservationIgnored private var saving: Task<Void, Never>?

	init(timer: TimerModel) throws {
		connection = try timer.app.account.rankedConnection()
		touches = timer.makeTouchRouter()
	}

	var canStart: Bool {
		guard let match, !reconnecting, !leaving, !confirmsExit, !match.ended, !match.me.disconnected,
			!match.waiting, !match.versionMismatch, pending == nil else { return false }
		return !scramble.isEmpty && round == match.completed
	}

	var displayedTime: Double {
		if let pending { return pending.time }
		if let match, match.waiting { return match.me.solves.last?.time ?? 0 }
		return 0
	}

	func run() async {
		while !closed && !Task.isCancelled {
			after(10) { $0.connection.close() }
			do {
				try await connection.listen(receive)
			} catch {
				guard !closed, !Task.isCancelled else { return }
				if case APIError.unauthorized = error { return end(error.localizedDescription) }
				if error is DecodingError { return end("Couldn’t read the match. Check for a CubeDesk update.") }
			}
			guard !closed, !Task.isCancelled else { return }
			guard code != nil else { return end("Lost connection to the lobby.") }
			reconnecting = true
			leaving = false
			confirmsExit = false
			try? await Task.sleep(for: .seconds(1))
		}
	}

	func heartbeat() async {
		while !closed && !Task.isCancelled {
			if let match, !match.ended, !reconnecting { connection.heartbeat(match.id) }
			try? await Task.sleep(for: .seconds(2))
		}
	}

	func close() {
		closed = true
		touches.cancelHold()
		timeout?.cancel()
		saving?.cancel()
		connection.close()
	}

	func enteredBackground() {
		guard !closed else { return }
		if code != nil {
			reconnecting = true
			confirmsExit = false
			leaving = false
			connection.close()
		} else {
			end("You left the lobby.")
		}
	}

	func ready() {
		guard case .found(let name, let deadline, false) = lobby, deadline > .now, let lobbyID else { return }
		lobby = .found(name, until: deadline, ready: true)
		connection.ready(lobbyID)
	}

	func cancel() {
		connection.cancelSearch()
		if case .found(_, _, true) = lobby {
			leaving = true
			after(5) { $0.end("Left the lobby.") }
		} else {
			end("Left the lobby.")
		}
	}

	func leave(abort: Bool) {
		guard let match, !match.ended, !reconnecting, !leaving else { return }
		guard !abort || match.canAbort else { return }
		leaving = true
		connection.leave(match.id, abort: abort)
		after(5) { $0.connection.close() }
	}

	func prepareRound() async {
		guard let match, !match.ended, !match.waiting, round != match.completed else { return }
		let next = await Scrambler.matchScramble(matchID: match.id, round: match.completed)
		guard !Task.isCancelled, self.match?.completed == match.completed else { return }
		scramble = next
		round = match.completed
	}

	func started(at date: Date) {
		guard canStart, let match else { return }
		error = nil
		if warning?.start == true { warning = nil }
		connection.startSolve(match.id, round: match.completed, at: date)
	}

	func finish(_ solve: Solve) {
		guard let match, !match.ended, !match.waiting, pending == nil else { return }
		guard (1...120).contains(solve.rawTime) else {
			error = "Ranked solves must take 1–120 seconds. Try again."
			return
		}
		pending = solve
		submit()
	}

	func submit() {
		guard let match, let pending, !reconnecting, !leaving, saving == nil else { return }
		error = nil
		saving = Task {
			do {
				try await connection.submit(pending, matchID: match.id)
				try await Task.sleep(for: .seconds(3))
				if self.pending?.id == pending.id { connection.close() }
			} catch let error as APIError {
				guard !Task.isCancelled else { return }
				self.error = error.localizedDescription
				if case .rejected = error { self.pending = nil }
			} catch {
				if !Task.isCancelled { self.error = APIError.interrupted.localizedDescription }
			}
			if !Task.isCancelled { saving = nil }
		}
	}

	private func receive(_ event: RankedEvent) {
		switch event {
		case .connected:
			if let code { connection.rejoin(code) } else { join() }
		case .lobby(let update):
			if code == nil { receive(update) }
		case .match(let update):
			guard update.code == code else { return }
			if let match, !update.ended, (update.me.solveCount < match.me.solveCount ||
				update.opponent.solveCount < match.opponent.solveCount) { return }
			if update.completed != match?.completed {
				scramble = ""
				warning = nil
			}
			if update.me.solves.count != match?.me.solves.count || update.ended {
				saving?.cancel()
				saving = nil
				pending = nil
				error = nil
				warning = nil
			}
			if match?.canAbort != update.canAbort || reconnecting || update.ended {
				confirmsExit = false
				leaving = false
			}
			if !leaving { timeout?.cancel() }
			match = update
			reconnecting = false
			if update.ended { close() } else if pending != nil && error == nil { submit() }
		case .unavailable:
			end("This match is no longer available.")
		case .warning(let start, let seconds):
			warning = (start, Date.now.addingTimeInterval(Double(seconds)))
		}
	}

	private func join() {
		requestID = UUID().uuidString
		lobby = .joining
		connection.join(requestID)
		after(10) { $0.end("Couldn’t join the lobby.") }
	}

	private func receive(_ update: LobbyUpdate) {
		let seconds = Double(update.remainingMs ?? 0) / 1000
		let deadline = Date.now.addingTimeInterval(seconds)
		switch update.status {
		case "cooldown" where requestID == update.requestId:
			lobby = .cooldown(until: deadline)
			after(seconds) { $0.join() }
		case "searching" where requestID == update.requestId:
			lobbyID = update.lobbyId
			lobby = .searching(since: .now)
			after(seconds) { $0.end("No opponent found this time.") }
		case "found" where lobbyID != nil && lobbyID == update.lobbyId:
			lobby = .found(update.opponent ?? "Opponent", until: deadline, ready: false)
			Haptics.shared.succeed()
			after(seconds + 2) { $0.end("The ready check expired.") }
		case "started" where lobbyID != nil && lobbyID == update.lobbyId:
			code = update.linkCode
			leaving = false
			lobby = .starting
			after(8) { $0.connection.close() }
		case "ended" where lobbyID != nil && lobbyID == update.lobbyId:
			switch update.reason {
			case "expired": end("No opponent found this time.")
			case "timeout": end("The ready check expired.")
			case "opponentLeft": end("Your opponent left the lobby.")
			case "replaced": end("You joined from another device.")
			case "cancelled": end("Left the lobby.")
			default: end("Couldn’t start a match.")
			}
		default: break
		}
	}

	private func end(_ message: String) {
		match = nil
		lobby = .ended(message)
		leaving = false
		close()
	}

	private func after(_ seconds: Double, perform: @escaping (RankedSession) -> Void) {
		timeout?.cancel()
		timeout = Task { [weak self] in
			try? await Task.sleep(for: .seconds(max(0, seconds)))
			if let self, !Task.isCancelled { perform(self) }
		}
	}
}
