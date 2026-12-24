import CubeDeskCore
import Foundation

extension SyncEngine {
	func pull(_ connection: Connection) async throws {
		let client = connection.client
		let store = connection.store
		async let userRequest = client.query("user.me", as: RemoteUser?.self)
		async let settingsRequest = client.query("setting.get", as: RemoteSettings?.self)

		guard let user = try await userRequest, user.id == connection.accountID else { throw APIError.unauthorized }
		let settings = try await settingsRequest ?? RemoteSettings()
		let position = try await store.run { try await $0.syncPosition() }
		let isFirstPull = position.revision == nil
		let sessions = isFirstPull ? try await client.query("session.list", as: [RemoteSession].self) : nil
		let keepsSelection = hasAdoptedSelection || hooks?.isTiming() == true

		_ = try await store.run {
			try await $0.apply(settings: settings, sessions: sessions, keepingSelection: keepsSelection)
		} then: { [weak self] result in
			self?.hasAdoptedSelection = true
			self?.hooks?.publish(result)
		}
		await hooks?.receiveUser(user)

		if let revision = position.revision, !position.needsFullDownload {
			try await pullChanges(since: revision, connection)
		} else {
			try await downloadEverything(connection)
		}
		if !hasLoadedDevices { try await pullDevices(connection) }
		hooks?.finishPull()
	}

	private func pullChanges(since revision: Int, _ connection: Connection) async throws {
		let latest: Int = try await connection.client.query("sync.rev")
		if latest == revision { return }

		let changes: RemoteChanges = try await connection.client.query("sync.changes", ["since": revision])
		guard changes.rev >= revision else { return try await downloadEverything(connection) }
		let result = try await connection.store.run {
			try await $0.apply(changes)
		} then: { [hooks] result in
			hooks?.publish(result)
		}
		if !result.matchesServer { try await downloadEverything(connection) }
	}

	private func downloadEverything(_ connection: Connection) async throws {
		status = .downloading
		let client = connection.client
		let revision: Int = try await client.query("sync.rev")
		let sessions: [RemoteSession] = try await client.query("session.list")
		let data = try await client.queryData("solve.list", timeout: 300)

		_ = try await connection.store.run { try await $0.beginFullDownload() }
		var reader = try SolveListReader(data)
		while let solves = try await reader.next() {
			try Task.checkCancellation()
			_ = try await connection.store.run { try await $0.stage(solves) }
		}
		_ = try await connection.store.run {
			try await $0.finishFullDownload(sessions: sessions, revision: revision)
		} then: { [hooks] result in
			hooks?.publish(result)
		}
	}

	private func pullDevices(_ connection: Connection) async throws {
		let devices: [RemoteSmartDevice] = try await connection.client.query("smartDevice.list")
		_ = try await connection.store.run {
			try await $0.apply(smartDevices: devices.map(\.device))
		} then: { [weak self] result in
			self?.hasLoadedDevices = true
			self?.hooks?.publish(result)
		}
	}
}

private struct SolveListReader: Sendable {
	private var reader: JSONArrayReader<RemoteSolve>

	init(_ data: Data) throws {
		reader = try JSONArrayReader(data)
	}

	nonisolated mutating func next() async throws -> [RemoteSolve]? {
		try reader.next(2000)
	}
}
