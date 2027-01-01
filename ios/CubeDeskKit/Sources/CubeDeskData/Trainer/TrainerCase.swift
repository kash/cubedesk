import Foundation

public enum TrainerLearningState: String, Codable, CaseIterable, Sendable {
	case learned
	case notLearned = "not_learned"
	case noData = "no_data"

	public var title: String {
		switch self {
		case .noData: "No Data"
		case .notLearned: "Not Learned"
		case .learned: "Learned"
		}
	}
}

public struct TrainerSolution: Identifiable, Hashable, Sendable {
	public enum Source: Sendable {
		case standard, popular, personal
	}

	public let text: String
	public let source: Source
	let savedID: String?

	public var id: String { text }
	public var canDelete: Bool { savedID != nil }
}

public struct TrainerCase: Identifiable, Hashable, Sendable {
	public let id: String
	public let eventType: String
	public let algoType: String
	public let name: String
	public let baseName: String
	public let groupName: String
	public let subgroupName: String
	public let sortOrder: Int
	public let description: String
	public let solution: String
	public let baseSolution: String
	public let alternateSolutions: [String]
	public let solutions: [TrainerSolution]
	public let scrambles: [String]
	public let baseScrambles: [String]
	public let colors: [String]
	public let rotate: Int
	public let threeD: Bool
	public let imageLink: String
	public let isFavorite: Bool
	public let learningState: TrainerLearningState
	public let hasOverrides: Bool

	public var isCustom: Bool { algoType == "Custom" }

	init(_ record: TrainerRecord, preferences: TrainerPreferences) {
		let overrides = preferences.overrides[record.id]
		id = record.id
		eventType = record.event_type
		algoType = record.algo_type
		name = overrides?.name ?? record.name
		baseName = record.name
		groupName = record.group_name?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
		subgroupName = record.subgroup_name?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
		sortOrder = record.sort_order ?? 0
		description = record.description ?? ""
		baseScrambles = (record.scrambles ?? "").trainerLines
		scrambles = overrides?.scrambles?.trainerLines ?? baseScrambles
		let colorText = (record.colors ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
		colors = colorText.isEmpty ? [] : colorText.split(separator: ",", omittingEmptySubsequences: false)
			.map { $0.trimmingCharacters(in: .whitespacesAndNewlines) }
		rotate = overrides?.rotate ?? record.rotate ?? 0
		threeD = record.three_d == true || (eventType == "333" && algoType == "F2L" && colors.count == 27)
		imageLink = record.img_link ?? ""
		isFavorite = preferences.favorites.contains(record.id)
		learningState = preferences.progress[record.id].flatMap(TrainerLearningState.init(rawValue:)) ?? .noData
		hasOverrides = overrides?.name != nil || overrides?.rotate != nil || overrides?.scrambles != nil

		let defaults = (record.solution ?? "").trainerLines
		baseSolution = defaults.first ?? ""
		alternateSolutions = defaults.dropFirst() + (record.alt_solutions ?? "").trainerLines
		let selected = overrides?.solution?.trainerText ?? ""
		var options: [TrainerSolution] = []
		var optionsByKey: [String: Int] = [:]
		func add(_ text: String, _ source: TrainerSolution.Source, savedID: String? = nil) {
			let key = text.trainerKey
			guard !text.isEmpty, optionsByKey[key] == nil else { return }
			optionsByKey[key] = options.count
			options.append(TrainerSolution(text: text, source: source, savedID: savedID))
		}
		add(baseSolution, .standard)
		for text in alternateSolutions { add(text, .standard) }
		for text in record.popular_solutions ?? [] { add(text.trainerText, .popular) }
		for saved in preferences.solutions[record.id] ?? [] {
			add(saved.solution.trainerText, .personal, savedID: saved.id)
		}
		add(selected, .personal)
		solutions = options
		let active = optionsByKey[selected.trainerKey].map { options[$0] }
		solution = active?.text ?? options.first?.text ?? ""
	}
}

extension String {
	var trainerText: String {
		split(whereSeparator: \.isWhitespace).joined(separator: " ")
	}

	var trainerLines: [String] {
		split(whereSeparator: \.isNewline).map { String($0).trainerText }.filter { !$0.isEmpty }
	}

	var trainerKey: String {
		if isEmpty { return "" }
		var text = self
		for face in ["U", "D", "L", "R", "F", "B"] where text.contains(face + "w") {
			text = text.replacingOccurrences(of: face + "w", with: face.lowercased())
		}
		return text.replacingOccurrences(of: "’", with: "'")
			.replacingOccurrences(of: "`", with: "'")
			.replacingOccurrences(of: "2'", with: "2")
			.split { $0.isWhitespace || "()[]".contains($0) }.joined(separator: " ")
	}
}
