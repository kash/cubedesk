import Foundation

struct TrainerRecord: Codable, Sendable {
	let id: String
	let name: String
	let event_type: String
	let algo_type: String
	var group_name: String?
	var subgroup_name: String?
	var sort_order: Int?
	var solution: String?
	var alt_solutions: String?
	var popular_solutions: [String]?
	var scrambles: String?
	var colors: String?
	var three_d: Bool?
	var description: String?
	var rotate: Int?
	var img_link: String?
}

struct TrainerOverride: Codable, Sendable {
	let cube_key: String
	var name: String?
	var rotate: Int?
	var scrambles: String?
	var solution: String?
}

struct SavedSolution: Codable, Sendable {
	let id: String
	let cube_key: String
	let solution: String
}

struct TrainerPreferences: Codable, Sendable {
	var custom: [String: TrainerRecord] = [:]
	var overrides: [String: TrainerOverride] = [:]
	var favorites: Set<String> = []
	var progress: [String: String] = [:]
	var solutions: [String: [SavedSolution]] = [:]
	var legacyProgress: Bool?

	mutating func migrateProgress() {
		for (id, state) in progress {
			if state == "learning" {
				favorites.insert(id)
				progress[id] = TrainerLearningState.notLearned.rawValue
			} else if state == "not_started" {
				progress[id] = nil
			}
		}
	}

	static func load(using client: APIClient) async throws -> TrainerPreferences {
		struct Favorite: Decodable, Sendable {
			let cube_key: String
		}
		struct Progress: Decodable, Sendable {
			let cube_key: String
			let learning_state: String
		}
		struct ProgressSnapshot: Decodable, Sendable {
			let favorites: [Favorite]
			let progress: [Progress]
		}

		async let custom: [TrainerRecord] = client.query("customTrainer.list")
		async let overrides: [TrainerOverride] = client.query("trainer.listAlgorithmOverrides")
		async let solutions: [SavedSolution] = client.query("trainer.listSolutions")

		var preferences = TrainerPreferences()
		let snapshot: ProgressSnapshot
		do {
			snapshot = try await client.mutate("trainer.syncProgress", [String: String]())
		} catch APIError.rejected(code: "NOT_FOUND", message: _) {
			async let favorites: [Favorite] = client.query("trainer.listFavorites")
			async let progress: [Progress] = client.query("trainer.listProgress")
			snapshot = try await ProgressSnapshot(favorites: favorites, progress: progress)
			preferences.legacyProgress = true
		}
		for record in try await custom { preferences.custom[record.id] = record }
		for record in try await overrides { preferences.overrides[record.cube_key] = record }
		for record in snapshot.favorites { preferences.favorites.insert(record.cube_key) }
		for record in snapshot.progress { preferences.progress[record.cube_key] = record.learning_state }
		preferences.solutions = Dictionary(grouping: try await solutions, by: \.cube_key)
		return preferences
	}
}

struct TrainerIndex: Sendable {
	var cases: [TrainerCase] = []
	var preferences: TrainerPreferences
	private var records: [String: TrainerRecord] = [:]
	private var indices: [String: Int] = [:]

	init(_ catalog: [TrainerRecord] = [], preferences: TrainerPreferences = TrainerPreferences()) {
		self.preferences = preferences
		self.preferences.migrateProgress()
		for record in catalog where records[record.id] == nil {
			records[record.id] = record
			update(record.id)
		}
		for id in preferences.custom.keys where records[id] == nil { update(id) }
	}

	func caseByID(_ id: String) -> TrainerCase? {
		indices[id].map { cases[$0] }
	}

	mutating func update(_ id: String) {
		if let record = records[id] ?? preferences.custom[id] {
			let item = TrainerCase(record, preferences: preferences)
			if let index = indices[id] {
				cases[index] = item
			} else {
				indices[id] = cases.count
				cases.append(item)
			}
		} else if let index = indices.removeValue(forKey: id) {
			cases.swapAt(index, cases.count - 1)
			cases.removeLast()
			if index < cases.count { indices[cases[index].id] = index }
		}
	}
}
