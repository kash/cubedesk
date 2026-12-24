import CubeDeskCore
import Foundation

@MainActor
public final class AppEnvironment {
	public let settings: SettingsStore
	public let library: Library
	public let account: AccountStore
	public let sync: SyncEngine
	public let smartDevices: SmartDeviceStore
	public let timerBackground: TimerBackgroundStore

	private let data: LocalData

	init(
		location: StorageLocation,
		client: APIClient,
		tokens: any SessionTokenStore
	) {
		data = LocalData(location: location, client: client, tokens: tokens)
		settings = data.settings
		library = data.library
		sync = data.sync
		smartDevices = data.smartDevices
		timerBackground = data.timerBackground
		account = data.account
	}

	public static func live() -> AppEnvironment {
		let directory = URL.applicationSupportDirectory.appending(path: "CubeDesk", directoryHint: .isDirectory)
		let environment = AppEnvironment(
			location: .directory(directory), client: APIClient(), tokens: KeychainTokenStore()
		)
		SystemEvents.forward(to: environment.sync)
		return environment
	}

	public static func inMemory(
		_ sample: SampleData? = nil,
		settings: AppSettings = AppSettings()
	) async -> AppEnvironment {
		let environment = offline()
		await environment.data.fill(with: sample, settings: settings)
		return environment
	}

	public static func preview(
		_ sample: SampleData? = .generate(),
		settings: AppSettings = AppSettings()
	) -> AppEnvironment {
		let environment = offline()
		Task { await environment.data.fill(with: sample, settings: settings) }
		return environment
	}

	private static func offline() -> AppEnvironment {
		AppEnvironment(
			location: .memory,
			client: APIClient { _ in throw URLError(.notConnectedToInternet) },
			tokens: MemoryTokenStore()
		)
	}

	public func start() async throws {
		try await data.start()
	}
}
