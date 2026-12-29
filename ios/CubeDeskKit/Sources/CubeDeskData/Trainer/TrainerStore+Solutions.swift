import Foundation

extension TrainerStore {
	public func editCase(_ id: String, name: String, rotate: Int, scrambles: [String]) async throws {
		let name = name.trimmingCharacters(in: .whitespacesAndNewlines)
		let scrambles = scrambles.joined(separator: "\n").trimmingCharacters(in: .whitespacesAndNewlines)
		guard name.utf16.count <= 250, scrambles.utf16.count <= 100_000 else {
			throw TrainerError("Use a shorter name or fewer scrambles.")
		}
		try await apply(.details(name.isEmpty ? nil : name, rotate, scrambles.isEmpty ? nil : scrambles), to: id)
	}

	public func resetCase(_ id: String) async throws {
		try await apply(.details(nil, nil, nil), to: id)
	}

	public func selectSolution(_ text: String, for id: String) async throws {
		guard let item = caseByID(id), item.solution != text,
			item.solutions.contains(where: { $0.text == text })
		else { return }
		let first = item.solutions.first
		let usesDefault = first?.source != .personal && first?.text == text
		try await apply(.solution(usesDefault ? nil : text), to: id)
	}

	public func addSolution(_ text: String, for id: String) async throws {
		let text = text.trainerText
		guard !text.isEmpty, text.utf16.count <= 1000 else {
			throw TrainerError("Use a solution between 1 and 1,000 characters.")
		}
		let key = text.trainerKey
		guard let item = caseByID(id), !item.solutions.contains(where: { $0.text.trainerKey == key }) else {
			throw TrainerError("That solution is already in the list.")
		}
		try await change { client, preferences in
			guard preferences.solutions[id, default: []].count < 20 else {
				throw TrainerError("You can add up to 20 solutions per case.")
			}
			let saved: SavedSolution
			if let client {
				saved = try await client.mutate("trainer.addSolution", ["cubeKey": id, "solution": text])
			} else {
				saved = SavedSolution(id: UUID().uuidString, cube_key: id, solution: text)
			}
			preferences.solutions[id, default: []].append(saved)
			return id
		}
		try await apply(.solution(text), to: id)
	}

	public func deleteSolution(_ solution: TrainerSolution, for id: String) async throws {
		guard let savedID = solution.savedID, let item = caseByID(id), item.solutions.contains(solution) else { return }
		if item.solution == solution.text { try await apply(.solution(nil), to: id) }
		try await change { client, preferences in
			try await client?.mutate("trainer.deleteSolution", ["id": savedID])
			preferences.solutions[id]?.removeAll { $0.id == savedID }
			return id
		}
	}

	private func apply(_ patch: OverridePatch, to id: String) async throws {
		struct Request: Encodable {
			let algoKey: String
			let input: OverridePatch
		}
		try await change { client, preferences in
			if let client {
				preferences.overrides[id] = try await client.mutate(
					"trainer.updateAlgorithmOverride", Request(algoKey: id, input: patch), as: TrainerOverride.self
				)
			} else {
				var value = preferences.overrides[id] ?? TrainerOverride(cube_key: id)
				switch patch {
				case .details(let name, let rotate, let scrambles):
					value.name = name
					value.rotate = rotate
					value.scrambles = scrambles
				case .solution(let text):
					value.solution = text
				}
				preferences.overrides[id] = value
			}
			return id
		}
	}
}

private enum OverridePatch: Encodable {
	case details(String?, Int?, String?)
	case solution(String?)

	private enum Key: CodingKey {
		case name, rotate, scrambles, solution
	}

	func encode(to encoder: any Encoder) throws {
		var values = encoder.container(keyedBy: Key.self)
		switch self {
		case .details(let name, let rotate, let scrambles):
			try values.encode(name, forKey: .name)
			try values.encode(rotate, forKey: .rotate)
			try values.encode(scrambles, forKey: .scrambles)
		case .solution(let solution):
			try values.encode(solution, forKey: .solution)
		}
	}
}
