import Foundation

extension TrainerStore {
	@discardableResult
	public func saveCustom(
		id: String? = nil,
		name: String,
		eventType: String,
		groupName: String,
		solution: String,
		scrambles: [String],
		colors: [String] = [],
		threeD: Bool = false,
		description: String? = nil,
		alternateSolutions: [String]? = nil
	) async throws -> String {
		struct Update: Encodable {
			let id: String
			let data: TrainerRecord
		}
		let name = name.trimmingCharacters(in: .whitespacesAndNewlines)
		let solution = solution.trimmingCharacters(in: .whitespacesAndNewlines)
		guard !name.isEmpty else { throw TrainerError("Enter a case name.") }
		guard name.utf16.count <= 250, groupName.utf16.count <= 250 else {
			throw TrainerError("Case and group names can be up to 250 characters each.")
		}
		guard (description?.utf16.count ?? 0) <= 300 else {
			throw TrainerError("Use up to 300 characters for your notes.")
		}
		guard !solution.isEmpty, solution.utf16.count <= 10_000 else {
			throw TrainerError("Enter a solution of up to 10,000 characters.")
		}
		if let id, caseByID(id)?.isCustom != true {
			throw TrainerError("This case is no longer available.")
		}
		return try await change { client, preferences in
			let previous = id.flatMap { preferences.custom[$0] }
			let input = TrainerRecord(
				id: id ?? UUID().uuidString.lowercased(),
				name: name,
				event_type: eventType,
				algo_type: "Custom",
				group_name: groupName.trimmingCharacters(in: .whitespacesAndNewlines),
				solution: solution,
				alt_solutions: alternateSolutions?.joined(separator: "\n") ?? previous?.alt_solutions,
				scrambles: scrambles.joined(separator: "\n"),
				colors: colors.joined(separator: ","),
				three_d: threeD,
				description: description ?? previous?.description
			)
			guard (input.scrambles?.utf16.count ?? 0) <= 100_000, (input.alt_solutions?.utf16.count ?? 0) <= 100_000 else {
				throw TrainerError("Use fewer scrambles or alternative solutions.")
			}
			let saved: TrainerRecord
			if let client {
				if let id {
					saved = try await client.mutate("customTrainer.update", Update(id: id, data: input))
				} else {
					saved = try await client.mutate("customTrainer.create", input)
				}
			} else {
				saved = input
			}
			preferences.custom[saved.id] = saved
			return saved.id
		}
	}

	public func deleteCustom(_ id: String) async throws {
		guard caseByID(id)?.isCustom == true else { return }
		try await change { client, preferences in
			try await client?.mutate("customTrainer.delete", ["id": id])
			preferences.custom[id] = nil
			preferences.favorites.remove(id)
			preferences.progress[id] = nil
			preferences.overrides[id] = nil
			preferences.solutions[id] = nil
			return id
		}
	}
}
