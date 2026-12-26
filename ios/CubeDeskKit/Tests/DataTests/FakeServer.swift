import Foundation

@testable import CubeDeskData

actor FakeServer {
	typealias Record = [String: Any]

	struct Failure: Error {
		let status: Int
		let code: String
	}

	var isOffline = false
	var assignsSessionIDs = false
	var rejectsLogin = false
	private(set) var calls: [String] = []
	private var solves: [String: Record] = [:]
	private var sessions: [String: Record] = [:]
	private var tombstones: [(kind: String, id: String, revision: Int)] = []
	private var settings: Record = ["event_type": "333", "custom_event_types": [Any]()]
	private var revision = 0
	private var lostResponses: [String: Int] = [:]
	private var failures: [String: Int] = [:]

	var solveIDs: Set<String> { Set(solves.keys) }
	var sessionCount: Int { sessions.count }

	nonisolated var client: APIClient {
		APIClient(baseURL: APIClient.productionURL) { try await self.respond(to: $0) }
	}

	func set(offline: Bool) { isOffline = offline }
	func assignSessionIDs() { assignsSessionIDs = true }
	func set(rejectsLogin: Bool) { self.rejectsLogin = rejectsLogin }
	func loseResponses(to path: String, _ count: Int = 1) { lostResponses[path] = count }
	func fail(_ path: String, times: Int) { failures[path] = times }
	func count(of path: String) -> Int { calls.count { $0 == path } }
	func isDNF(_ id: String) -> Bool { solves[id]?["dnf"] as? Bool == true }
	func sessionID(of id: String) -> String? { solves[id]?["session_id"] as? String }

	func deleteSession(_ id: String) {
		sessions[id] = nil
		solves = solves.filter { $0.value["session_id"] as? String != id }
		record("session", id)
	}

	func deleteSolve(_ id: String, leavingRecord: Bool = true) {
		solves[id] = nil
		if leavingRecord { record("solve", id) } else { revision += 1 }
	}

	private func record(_ kind: String, _ id: String) {
		revision += 1
		tombstones.append((kind, id, revision))
	}

	private func respond(to request: URLRequest) throws -> (Data, HTTPURLResponse) {
		guard let url = request.url, !isOffline else { throw URLError(.notConnectedToInternet) }
		let path = url.lastPathComponent
		calls.append(path)
		let query = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems?.first?.value
		let body = request.httpBody ?? query.map { Data($0.utf8) }
		let input = try body.map { try JSONSerialization.jsonObject(with: $0) as? Record ?? [:] } ?? [:]

		var status = 200
		var content: Record
		do {
			content = ["result": ["data": try answer(path, input)]]
		} catch let failure as Failure {
			status = failure.status
			content = ["error": ["message": failure.code, "data": ["code": failure.code]]]
		}
		if let remaining = lostResponses[path], remaining > 0 {
			lostResponses[path] = remaining - 1
			throw URLError(.networkConnectionLost)
		}
		let headers = path == "auth.logIn" ? ["Set-Cookie": "session=token; Path=/; HttpOnly"] : [:]
		let response = HTTPURLResponse(url: url, statusCode: status, httpVersion: nil, headerFields: headers)
		return (try JSONSerialization.data(withJSONObject: content), response ?? HTTPURLResponse())
	}

	private func answer(_ path: String, _ input: Record) throws -> Any {
		let id = input["id"] as? String ?? ""
		if let remaining = failures[path], remaining > 0 {
			failures[path] = remaining - 1
			throw Failure(status: 500, code: "INTERNAL_SERVER_ERROR")
		}
		if rejectsLogin, path != "auth.logIn" { throw Failure(status: 401, code: "UNAUTHORIZED") }
		switch path {
		case "auth.logIn": return ["id": "user"]
		case "user.me": return ["id": "user", "username": "tester", "email": "tester@cubedesk.test"]
		case "setting.get": return settings
		case "setting.set": settings.merge(input) { $1 }
		case "session.list": return Array(sessions.values)
		case "session.create":
			let id = assignsSessionIDs ? "assigned-\(sessions.count)" : id
			revision += 1
			sessions[id] = [
				"id": id, "name": input["name"] ?? "", "order": sessions.count, "rev": revision,
				"created_at": Date.now.ISO8601Format(.iso8601(timeZone: .gmt, includingFractionalSeconds: true)),
			]
			return ["id": id]
		case "solve.list": return Array(solves.values)
		case "solve.get":
			guard let solve = solves[id] else { throw Failure(status: 404, code: "NOT_FOUND") }
			return solve
		case "solve.create":
			if solves[id] != nil { throw Failure(status: 500, code: "INTERNAL_SERVER_ERROR") }
			guard let session = input["session_id"] as? String, sessions[session] != nil else {
				throw Failure(status: 404, code: "NOT_FOUND")
			}
			revision += 1
			let defaults: Record = [
				"user_id": "user", "bulk": false, "from_timer": true, "created_at": "2026-01-01T00:00:00.000Z",
			]
			solves[id] = input.merging(defaults) { $1 }.merging(["rev": revision]) { $1 }
			return ["id": id]
		case "solve.update":
			guard var solve = solves[id] else { throw Failure(status: 404, code: "NOT_FOUND") }
			revision += 1
			solve.merge(input["input"] as? Record ?? [:]) { $1 }
			solve["rev"] = revision
			solves[id] = solve
			return ["id": id]
		case "solve.delete":
			guard solves[id] != nil else { throw Failure(status: 404, code: "NOT_FOUND") }
			deleteSolve(id)
		case "sync.rev": return revision
		case "sync.changes":
			let since = input["since"] as? Int ?? 0
			let isNew: (Record) -> Bool = { ($0["rev"] as? Int ?? 0) > since }
			let deleted = tombstones.filter { $0.revision > since }
			return [
				"rev": revision, "solves": solves.values.filter(isNew), "sessions": sessions.values.filter(isNew),
				"deletedSolveIds": deleted.filter { $0.kind == "solve" }.map(\.id),
				"deletedSessionIds": deleted.filter { $0.kind == "session" }.map(\.id),
				"solveCount": solves.count, "sessionCount": sessions.count,
			]
		case "smartDevice.list": return [Any]()
		case "user.updateOfflineHash": break
		default: throw Failure(status: 404, code: "NOT_FOUND")
		}
		return NSNull()
	}
}
