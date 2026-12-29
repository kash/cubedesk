import CubeDeskCore
import Foundation

enum StorageLocation: Sendable {
	case directory(URL)
	case memory
}

@MainActor
final class LocalData {
	struct Opening: Sendable {
		let token: String?
		let database: Database
		let data: StoredData
	}

	let settings: SettingsStore
	let library: Library
	let sync = SyncEngine()
	let smartDevices = SmartDeviceStore()
	let trainer = TrainerStore()
	private(set) lazy var account = AccountStore(client: client, tokens: tokens) { [unowned self] account, isNew in
		try await open(account, isNew: isNew)
	} closeData: { [unowned self] account, deleting in
		try await logOut(account, deleting: deleting)
	} forget: { [unowned self] in
		deviceState.update { $0.lastAccount = nil }
	}

	private let location: StorageLocation
	private let root: URL
	private let client: APIClient
	private let tokens: any SessionTokenStore
	private let deviceState: DeviceStateStore
	private var opening: Task<Opening, any Error>?
	private var store: LocalStore?
	private var inMemoryGuest: Database?
	private var openAccountID: String?
	private var hasDeferredResult = false

	init(location: StorageLocation, client: APIClient, tokens: any SessionTokenStore) {
		self.location = location
		self.client = client
		self.tokens = tokens
		switch location {
		case .directory(let url):
			root = url
			deviceState = DeviceStateStore(url: url.appending(path: "device.json"))
		case .memory:
			root = URL.temporaryDirectory.appending(path: "CubeDesk-\(UUID().uuidString)")
			deviceState = DeviceStateStore(url: nil)
		}
		settings = SettingsStore(deviceState: deviceState)
		library = Library(settings: settings)
	}

	@discardableResult
	func beginOpening() -> Task<Opening, any Error> {
		if let opening { return opening }
		let accountID = deviceState.value.accountID
		let account = (directory(accountID: accountID), databaseURL(accountID: accountID))
		let guest = (directory(accountID: nil), databaseURL(accountID: nil))
		let task = Task.detached(priority: .userInitiated) { [tokens] in
			let token = accountID.flatMap { tokens.token(for: $0) }
			if token == nil { tokens.removeAll() }
			let (directory, url) = token == nil ? guest : account
			let database = try Self.openDatabase(in: directory, at: url, recordsChanges: token != nil)
			return Opening(token: token, database: database, data: try await database.storedData())
		}
		opening = task
		return task
	}

	func start() async throws {
		guard store == nil else { return }
		account.remember(deviceState.value.lastAccount)
		let id = deviceState.value.accountID
		let task = beginOpening()
		opening = nil
		let opened = try await task.value
		if let id, opened.token != nil {
			let known = try await open(accountID: id, opened: opened).account
			if account.account == nil { account.restore(known ?? Account(id: id, username: "", email: "")) }
		} else {
			account.hasBeenLoggedOut = id != nil
			try await open(accountID: nil, opened: opened)
		}
	}

	private func endLogin(of accountID: String) {
		Task {
			while settings.isTiming { try? await Task.sleep(for: .milliseconds(100)) }
			guard openAccountID == accountID, (try? await open(accountID: nil)) != nil else { return }
			try? tokens.save(nil, for: accountID)
			account.endLogin()
		}
	}

	func fill(with sample: SampleData?, settings values: AppSettings) async {
		do {
			let database = try Database(url: nil, recordsChanges: false)
			if let sample {
				for session in sample.sessions.reversed() {
					try await database.perform(
						.createSession(id: session.id, name: session.name, createdAt: session.createdAt)
					)
				}
				try await database.insert(sample.solves.map { SolvePayload($0) })
			}
			await attach(LocalStore(database), try await database.storedData(), accountID: nil)
			settings.update {
				$0 = values
				$0.sessionID = values.sessionID ?? sample?.sessions.first?.id ?? library.sessions.first?.id
			}
			while !library.isLoaded { try await Task.sleep(for: .milliseconds(5)) }
		} catch {
			assertionFailure("Could not prepare sample data: \(error)")
		}
	}

	private func open(_ account: Account, isNew: Bool) async throws {
		if account.id == openAccountID, let store {
			await connect(store, accountID: account.id)
		} else {
			let guest = try await guestToImport(into: account, isNew: isNew)
			try await open(accountID: account.id, importing: guest, isNew: isNew)
		}
		await save(account)
	}

	private func guestToImport(into destination: Account, isNew: Bool) async throws -> LocalStore? {
		guard openAccountID == nil, let store else { return nil }
		let count = try await store.run { try await $0.solveCount() }
		guard count > 0 else { return isNew ? store : nil }
		let confirmed = await account.confirmGuestImport?(destination, count)
		return confirmed == true ? store : nil
	}

	@discardableResult
	private func open(
		accountID: String?, opened: Opening? = nil, importing guest: LocalStore? = nil, isNew: Bool = false
	) async throws -> StoredData {
		let database = if let opened { opened.database } else { try await openDatabase(accountID: accountID) }
		let data: StoredData
		if let guest {
			await guest.stopWriting()
			do {
				data = try await database.merge(guest.database.guestData(), includingSettings: isNew)
			} catch {
				guest.resumeWriting()
				throw error
			}
		} else if let opened {
			data = opened.data
		} else {
			data = try await database.storedData()
		}

		let next = await LocalStore(database)
		await setAccountID(accountID)
		await sync.detach()
		let previous = store
		let keepsGuest = openAccountID == nil && guest == nil && accountID != nil
		await attach(next, data, accountID: accountID, token: opened?.token)
		if keepsGuest, case .memory = location {
			inMemoryGuest = previous?.database
		} else {
			await previous?.close()
		}
		if let guest {
			guest.lateOperations.forEach(library.perform)
			try? removeDirectory(accountID: nil)
		}
		return data
	}

	private func setAccountID(_ id: String?) async {
		if deviceState.value.accountID != id { deviceState.update { $0.accountID = id } }
		await deviceState.flush()
	}

	private func logOut(_ account: Account, deleting: Bool) async throws {
		let previous = store
		try await open(accountID: nil)
		if deleting || previous?.outboxCounts.pending == 0 { try? removeDirectory(accountID: account.id) }
	}

	private func attach(_ store: LocalStore, _ data: StoredData, accountID: String?, token: String? = nil) async {
		self.store = store
		openAccountID = accountID
		hasDeferredResult = false
		settings.onTimingEnded = { [weak self] in self?.applyDeferredResult() }
		settings.attach(store, settings: data.settings, eventTypes: data.eventTypes)
		smartDevices.attach(store, devices: data.smartDevices)
		library.attach(store, sessions: data.sessions)
		if let accountID {
			await connect(store, accountID: accountID, token: token)
		} else {
			library.client = nil
			library.ensureCurrentSession()
			let sessionID = UUID().uuidString
			let guestClient = client.authorized(with: nil)
			trainer.attach(client: guestClient, location: location, accountDirectory: nil)
			store.onOperation = { [weak store] operation in
				guard case .createSolve = operation, store?.writeError == nil else { return }
				Task {
					try? await guestClient.mutate("demoSolve.create", ["demo_session_id": sessionID])
				}
			}
		}
	}

	private func connect(_ store: LocalStore, accountID: String, token: String? = nil) async {
		let client = client.authorized(with: token ?? tokens.token(for: accountID))
		library.client = client
		trainer.attach(client: client, location: location, accountDirectory: directory(accountID: accountID))
		sync.hooks = SyncEngine.Hooks(
			publish: { [weak self] result in self?.publish(result, from: store) },
			receiveUser: { [weak self] user in await self?.receive(user) },
			finishPull: { [weak self] in self?.settleSelection() },
			isTiming: { [weak self] in self?.settings.isTiming ?? false },
			endLogin: { [weak self] in self?.endLogin(of: accountID) }
		)
		await sync.attach(SyncEngine.Connection(accountID: accountID, client: client, store: store))
	}

	private func publish(_ result: ServerDataResult, from store: LocalStore) {
		guard store === self.store else { return }
		store.learn(result.aliases)
		if settings.isTiming {
			hasDeferredResult = true
			return
		}
		settings.integrate(result)
		smartDevices.integrate(result)
		library.integrate(result)
	}

	private func applyDeferredResult() {
		guard hasDeferredResult, let store else { return }
		hasDeferredResult = false
		Task {
			_ = try? await store.run {
				try await $0.result(.everything)
			} then: { [self] result in
				publish(result, from: store)
				settleSelection()
			}
		}
	}

	private func settleSelection() {
		if hasDeferredResult { return }
		library.ensureCurrentSession()
		settings.ensureKnownEvent()
	}

	private func receive(_ user: RemoteUser) async {
		guard user.id == openAccountID else { return }
		let current = Account(user)
		if account.account != current { account.restore(current) }
		await save(current)
	}

	private func save(_ account: Account) async {
		if deviceState.value.lastAccount != account { deviceState.update { $0.lastAccount = account } }
		self.account.remember(account)
		guard let json = try? JSONEncoder().encode(account) else { return }
		_ = try? await store?.run { try await $0.setMetadata(.account, String(decoding: json, as: UTF8.self)) }
	}

	private func openDatabase(accountID: String?) async throws -> Database {
		if accountID == nil, let inMemoryGuest {
			self.inMemoryGuest = nil
			return inMemoryGuest
		}
		let directory = directory(accountID: accountID)
		let url = databaseURL(accountID: accountID)
		return try await Task.detached(priority: .userInitiated) {
			try Self.openDatabase(in: directory, at: url, recordsChanges: accountID != nil)
		}.value
	}

	private nonisolated static func openDatabase(in directory: URL, at url: URL?, recordsChanges: Bool) throws -> Database {
		try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
		do {
			return try Database(url: url, recordsChanges: recordsChanges)
		} catch let error as SQLiteError where error.isDamaged {
			guard let url else { throw error }
			let copy = url.deletingLastPathComponent().appending(path: "damaged-\(UUID().uuidString).sqlite")
			try FileManager.default.moveItem(at: url, to: copy)
			return try Database(url: url, recordsChanges: recordsChanges)
		}
	}

	private func databaseURL(accountID: String?) -> URL? {
		switch location {
		case .directory: directory(accountID: accountID).appending(path: "library.sqlite")
		case .memory: nil
		}
	}

	private func directory(accountID: String?) -> URL {
		root.appending(path: accountID.map { "accounts/\($0)" } ?? "guest", directoryHint: .isDirectory)
	}

	private func removeDirectory(accountID: String?) throws {
		let url = directory(accountID: accountID)
		if FileManager.default.fileExists(atPath: url.path(percentEncoded: false)) {
			try FileManager.default.removeItem(at: url)
		}
	}
}
