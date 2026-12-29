import Foundation

actor TrainerSource {
	let client: APIClient?
	private let publicClient: APIClient
	private let catalogURL: URL?
	private let preferencesURL: URL?
	private var catalog: [TrainerRecord] = []

	init(client: APIClient, root: URL?, accountDirectory: URL?) {
		self.client = accountDirectory == nil ? nil : client
		publicClient = client.authorized(with: nil)
		catalogURL = root?.appending(path: "trainer-catalog.json")
		if let accountDirectory {
			preferencesURL = root == nil ? nil : accountDirectory.appending(path: "trainer.json")
		} else {
			preferencesURL = root?.appending(path: "guest-trainer.json")
		}
	}

	func cached() -> TrainerIndex {
		catalog = read(catalogURL) ?? []
		return TrainerIndex(catalog, preferences: read(preferencesURL) ?? TrainerPreferences())
	}

	func fetch(previous: TrainerPreferences) async -> (TrainerIndex, String?) {
		async let records: [TrainerRecord] = publicClient.query("trainer.algorithms")
		async let personal = loadPreferences(previous: previous)
		var preferences = previous
		var message: String?
		do {
			catalog = try await records
			try? write(catalog, to: catalogURL)
		} catch {
			message = error.localizedDescription
		}
		do {
			preferences = try await personal
		} catch {
			message = error.localizedDescription
		}
		return (TrainerIndex(catalog, preferences: preferences), message)
	}

	func save(_ preferences: TrainerPreferences) throws {
		try write(preferences, to: preferencesURL)
	}

	private func loadPreferences(previous: TrainerPreferences) async throws -> TrainerPreferences {
		guard let client else { return previous }
		return try await TrainerPreferences.load(using: client)
	}

	private func read<T: Decodable>(_ url: URL?) -> T? {
		guard let url, let data = try? Data(contentsOf: url) else { return nil }
		return try? JSONDecoder().decode(T.self, from: data)
	}

	private func write(_ value: some Encodable, to url: URL?) throws {
		guard let url else { return }
		try JSONEncoder().encode(value).write(to: url, options: .atomic)
	}
}
