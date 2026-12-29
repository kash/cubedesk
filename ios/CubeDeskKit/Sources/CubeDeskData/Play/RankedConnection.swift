import CubeDeskCore
import Foundation

extension AccountStore {
	public func rankedConnection() throws -> RankedConnection {
		guard let account else { throw AccountError.notLoggedIn }
		return try RankedConnection(client: authorizedClient(), userID: account.id)
	}
}

public struct LobbyUpdate: Decodable, Sendable {
	public let status: String
	public let requestId: String?
	public let lobbyId: String?
	public let remainingMs: Int?
	public let opponent: String?
	public let reason: String?
	public let linkCode: String?
}

public enum RankedEvent: Sendable {
	case connected
	case lobby(LobbyUpdate)
	case match(RankedMatch)
	case unavailable
	case warning(start: Bool, seconds: Int)
}

@MainActor
public final class RankedConnection {
	private let client: APIClient
	private let userID: String
	private var socket: URLSessionWebSocketTask?
	private var gameSessionID: String?

	fileprivate init(client: APIClient, userID: String) {
		self.client = client
		self.userID = userID
	}

	public func listen(_ receive: (RankedEvent) -> Void) async throws {
		guard let token = client.token,
			var url = URLComponents(url: client.baseURL, resolvingAgainstBaseURL: false)
		else { throw AccountError.notLoggedIn }
		url.scheme = url.scheme == "https" ? "wss" : "ws"
		url.path = "/socket.io/"
		url.query = "EIO=4&transport=websocket"
		guard let endpoint = url.url else { throw URLError(.badURL) }
		var request = URLRequest(url: endpoint, timeoutInterval: 10)
		request.setValue("session=\(token)", forHTTPHeaderField: "Cookie")
		let task = APIClient.session.webSocketTask(with: request)
		socket = task
		task.resume()
		defer {
			if socket === task { close() }
		}
		while !Task.isCancelled, socket === task {
			let message = try await task.receive()
			guard socket === task, !Task.isCancelled else { return }
			guard case .string(let packet) = message else { continue }
			switch packet {
			case "2":
				try await task.send(.string("3"))
			case _ where packet.hasPrefix("0"):
				try await task.send(.string(#"40{"scrambleVersion":3}"#))
			case _ where packet.hasPrefix("40"):
				receive(.connected)
			case _ where packet.hasPrefix("44"):
				throw APIError.unauthorized
			case "1", "41":
				throw APIError.interrupted
			case _ where packet.hasPrefix("42"):
				let event = try await SocketEvent.decode(packet)
				guard socket === task, !Task.isCancelled else { return }
				switch event {
				case .lobby(let update): receive(.lobby(update))
				case .match(let update):
					guard let match = RankedMatch(update, userID: userID) else { return receive(.unavailable) }
					receive(.match(match))
				case .warning(let id, let start, let seconds) where id == userID:
					receive(.warning(start: start, seconds: seconds))
				default: break
				}
			default: break
			}
		}
	}

	public func close() {
		socket?.cancel(with: .normalClosure, reason: nil)
		socket = nil
	}

	public func join(_ requestID: String) { emit(["playerJoinedLobby", requestID]) }
	public func ready(_ lobbyID: String) { emit(["playerReadyForMatch", lobbyID]) }
	public func cancelSearch() { emit(["playerLeftLobby"]) }
	public func rejoin(_ code: String) { emit(["playerJoinedMatchByLinkCode", code]) }
	public func heartbeat(_ id: String) { emit(["matchHeartbeat", id]) }
	public func leave(_ id: String, abort: Bool) {
		emit([abort ? "playerAbortedMatch" : "playerResignedMatch", id])
	}

	public func startSolve(_ id: String, round: Int, at date: Date) {
		emit(["playerStartedSolve", id, date.milliseconds, round])
	}

	private func emit(_ args: [Any]) {
		guard let socket, let data = try? JSONSerialization.data(withJSONObject: args) else { return }
		socket.send(.string("42" + String(decoding: data, as: UTF8.self))) { error in
			if error != nil { socket.cancel(with: .goingAway, reason: nil) }
		}
	}

	public func submit(_ solve: Solve, matchID: String) async throws {
		if gameSessionID == nil {
			let session: RemoteID = try await client.mutate(
				"game.createSession", ["gameType": "HEAD_TO_HEAD", "matchId": matchID]
			)
			gameSessionID = session.id
		}
		var payload = SolvePayload(solve)
		payload.match_id = matchID
		payload.game_session_id = gameSessionID
		payload.smart_device_id = nil
		try await client.mutate("solve.create", payload)
	}
}

private enum SocketEvent: Decodable, Sendable {
	case lobby(LobbyUpdate)
	case match(MatchUpdate)
	case warning(userID: String, start: Bool, seconds: Int)
	case other

	static func decode(_ packet: String) async throws -> Self {
		try JSONDecoder().decode(Self.self, from: Data(packet.utf8.dropFirst(2)))
	}

	init(from decoder: any Decoder) throws {
		var args = try decoder.unkeyedContainer()
		let name = try args.decode(String.self)
		switch name {
		case "lobbyUpdate": self = .lobby(try args.decode(LobbyUpdate.self))
		case "matchUpdated", "matchStarted": self = .match(try args.decode(MatchUpdate.self))
		case "inactivityBeforeSolveStartsWarning", "solveTakingTooLongWarning":
			let user = try args.decode(RemoteID.self)
			self = .warning(
				userID: user.id, start: name == "inactivityBeforeSolveStartsWarning", seconds: try args.decode(Int.self)
			)
		default: self = .other
		}
	}
}
