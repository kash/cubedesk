import CubeDeskCore
import Foundation

enum StorageLocation: Sendable {
	case directory(URL)
	case memory
}

@MainActor
final class LocalData {
	let settings: SettingsStore
	let library: Library
	let sync = SyncEngine()
	let smartDevices = SmartDeviceStore()
	let timerBackground = TimerBackgroundStore()
	private(set) lazy var account = AccountStore(client: client, tokens: tokens) { [unowned self] account, isNew in
		try await open(account, isNew: isNew)
	} eraseData: { [unowned self] account in
		try await erase(account)
	}

	private let location: StorageLocation
	private let root: URL
	private let client: APIClient
	private let tokens: any SessionTokenStore
	private let deviceState: DeviceStateStore
	private var store: LocalStore?
	private var openAccountID: String?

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

	func start() async throws {
		guard store == nil else { return }
		if let id = deviceState.value.accountID {
			try await open(accountID: id)
			let saved = try await store?.database.metadata(.account)
			let known = saved.flatMap { try? JSONDecoder().decode(Account.self, from: Data($0.utf8)) }
			account.restore(known ?? Account(id: id, username: "", email: ""))
		} else {
			try await open(accountID: nil)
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
			try await attach(LocalStore(database), accountID: nil)
			settings.update {
				$0 = values
				$0.sessionID = values.sessionID ?? sample?.sessions.first?.id ?? library.sessions.first?.id
			}
			while !library.isLoaded { try await Task.sleep(for: .milliseconds(5)) }
		} catch {
			assertionFailure("Could not prepare sample data: \(error)")
		}
	}

	private func open(_ account: Account?, isNew: Bool) async throws {
		if let account, account.id == openAccountID, let store {
			await connect(store, accountID: account.id)
		} else {
			try await open(accountID: account?.id, isNew: isNew)
			deviceState.update { $0.accountID = account?.id }
			await deviceState.flush()
		}
		if let account { await save(account) }
	}

	private func open(accountID: String?, isNew: Bool = false) async throws {
		if let accountID, let guest = try await guestData() {
			let database = try openDatabase(accountID: accountID)
			try await database.merge(guest, includingSettings: isNew)
			if isNew { try await moveTimerBackground(to: database, accountID: accountID) }
			let guestStore = store
			await close()
			try await attach(LocalStore(database), accountID: accountID)
			guestStore?.lateOperations.forEach(library.perform)
			try removeDirectory(accountID: nil)
		} else {
			let database = try openDatabase(accountID: accountID)
			await close()
			try await attach(LocalStore(database), accountID: accountID)
		}
	}

	private func erase(_ account: Account) async throws {
		deviceState.update {
			$0.accountID = nil
			$0.settings.lockedScramble = nil
		}
		await deviceState.flush()
		await close()
		try removeDirectory(accountID: account.id)
		settings.forgetLockedScramble()
		try await open(accountID: nil)
	}

	private func close() async {
		await sync.detach()
		await store?.close()
		store = nil
		openAccountID = nil
	}

	private func attach(_ store: LocalStore, accountID: String?) async throws {
		let database = store.database
		self.store = store
		openAccountID = accountID
		settings.attach(store, settings: try await database.settingValues(), eventTypes: try await database.eventTypes())
		smartDevices.attach(store, devices: try await database.smartDevices())
		timerBackground.attach(
			store,
			directory: directory(accountID: accountID),
			fileName: try await database.metadata(.backgroundFile)
		)
		library.attach(store, sessions: try await database.sessions())
		if let accountID {
			await connect(store, accountID: accountID)
		} else {
			library.client = nil
			library.ensureCurrentSession()
		}
	}

	private func connect(_ store: LocalStore, accountID: String) async {
		let client = client.authorized(with: tokens.token(for: accountID))
		library.client = client
		sync.hooks = SyncEngine.Hooks(
			publish: { [weak self] result in self?.publish(result, from: store) },
			receiveUser: { [weak self] user in await self?.receive(user, client) },
			finishPull: { [weak self] in
				self?.library.ensureCurrentSession()
				self?.settings.ensureKnownEvent()
			},
			isTiming: { [weak self] in self?.settings.isTiming ?? false },
			readTimerBackground: { [weak self] in await self?.timerBackground.imageData($0) }
		)
		await sync.attach(SyncEngine.Connection(accountID: accountID, client: client, store: store))
	}

	private func publish(_ result: ServerDataResult, from store: LocalStore) {
		guard store === self.store else { return }
		store.learn(result.aliases)
		settings.integrate(result)
		smartDevices.integrate(result)
		library.integrate(result)
	}

	private func receive(_ user: RemoteUser, _ client: APIClient) async {
		guard user.id == openAccountID else { return }
		let current = Account(user)
		if account.account != current {
			account.restore(current)
			await save(current)
		}
		await timerBackground.integrate(serverPath: user.timer_background?.storage_path, client: client)
	}

	private func save(_ account: Account) async {
		guard let json = try? JSONEncoder().encode(account) else { return }
		_ = try? await store?.run { try await $0.setMetadata(.account, String(decoding: json, as: UTF8.self)) }
	}

	private func guestData() async throws -> GuestData? {
		if openAccountID == nil, let store {
			await store.stopWriting()
			return try await store.database.guestData()
		}
		let url = databaseURL(accountID: nil)
		guard let url, FileManager.default.fileExists(atPath: url.path(percentEncoded: false)) else { return nil }
		let database = try Database(url: url, recordsChanges: false)
		let data = try await database.guestData()
		await database.close()
		return data
	}

	private func moveTimerBackground(to database: Database, accountID: String) async throws {
		guard let image = timerBackground.imageURL else { return }
		let destination = directory(accountID: accountID).appending(path: image.lastPathComponent)
		try FileManager.default.copyItem(at: image, to: destination)
		try await database.perform(.uploadTimerBackground(fileName: image.lastPathComponent))
	}

	private func openDatabase(accountID: String?) throws -> Database {
		try FileManager.default.createDirectory(at: directory(accountID: accountID), withIntermediateDirectories: true)
		let url = databaseURL(accountID: accountID)
		do {
			return try Database(url: url, recordsChanges: accountID != nil)
		} catch let error as SQLiteError where error.isDamaged {
			guard let url else { throw error }
			let copy = url.deletingLastPathComponent().appending(path: "damaged-\(UUID().uuidString).sqlite")
			try FileManager.default.moveItem(at: url, to: copy)
			return try Database(url: url, recordsChanges: accountID != nil)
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
