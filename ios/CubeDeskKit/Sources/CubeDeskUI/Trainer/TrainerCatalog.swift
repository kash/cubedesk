import CubeDeskCore
import CubeDeskData
import CubeDeskPuzzles
import SwiftUI

struct TrainerSet: Hashable, Identifiable {
	let eventType: String
	let name: String

	var id: String { eventType + "/" + name }
	var event: EventType { EventType.builtIn(id: eventType) ?? EventType(id: eventType, name: eventType, scramble: "none") }
	var title: String { "\(event.name) \(name)" }
	var summary: String? {
		switch id {
		case "333/OLL": "Orient the last layer"
		case "333/PLL": "Permute the last layer"
		case "333/F2L": "Pair corners and edges to solve the first two layers"
		case "333/COLL": "Solve the last layer corners while the edges stay oriented"
		case "333/ZBLL": "Solve the whole last layer in one look when the edges are oriented"
		case "333/CMLL": "Solve the last layer corners in Roux"
		case "333/ELL": "Solve the last layer edges when the corners are done"
		case "333/CLL": "Solve the last layer corners, ignoring the edges"
		case "222/CLL": "Solve the last layer in one look"
		case "222/OLL": "Orient the last layer for Ortega"
		case "444/Reduction": "Pair the last two edges and fix parity"
		default: name == "Custom" ? "Cases you added yourself" : nil
		}
	}
}

extension TrainerCase {
	var set: TrainerSet { TrainerSet(eventType: eventType, name: algoType) }
	var title: String { Int(name) == nil ? name : "\(algoType) \(name)" }
	var setup: String? { TrainerMoves.inverse(solution) ?? scrambles.first }
	var setups: [String] {
		if !scrambles.isEmpty { return scrambles }
		guard TrainerMoves.cubeSize(for: eventType) != nil, let inverse = TrainerMoves.inverse(solution) else { return [] }
		return [inverse]
	}

	var slot: String? {
		guard algoType == "F2L", eventType == "333", colors.count == 27 else { return nil }
		switch (colors[4], colors[22]) {
		case ("#19C76B", "#FF8A06"): return "front right"
		case ("#FF4343", "#19C76B"): return "back right"
		case ("#3885FF", "#FF4343"): return "back left"
		case ("#FF8A06", "#3885FF"): return "front left"
		default: return nil
		}
	}

	static func precedes(_ a: Self, _ b: Self) -> Bool {
		if a.sortOrder != b.sortOrder { return a.sortOrder < b.sortOrder }
		return a.name.localizedStandardCompare(b.name) == .orderedAscending
	}

	func matches(_ terms: [Substring]) -> Bool {
		guard !terms.isEmpty else { return true }
		let words = [title, baseName, groupName, subgroupName, solution].joined(separator: " ")
			.lowercased().split(whereSeparator: \.isWhitespace)
		return terms.allSatisfy { term in words.contains { $0.hasPrefix(term) } }
	}
}

struct TrainerCatalog {
	private static let order = [
		"333": ["OLL", "PLL", "F2L", "COLL", "ZBLL", "CMLL", "ELL", "CLL"],
		"222": ["CLL", "OLL", "EG1", "EG2"],
	]

	let sets: [TrainerSet]
	let bySet: [TrainerSet: [TrainerCase]]

	init(_ cases: [TrainerCase]) {
		bySet = Dictionary(grouping: cases, by: \.set)
		let events = EventType.defaults.map(\.id)
		sets = bySet.keys.sorted { a, b in
			if a.eventType != b.eventType {
				let left = events.firstIndex(of: a.eventType) ?? events.count
				let right = events.firstIndex(of: b.eventType) ?? events.count
				return left == right ? a.eventType < b.eventType : left < right
			}
			let order = Self.order[a.eventType] ?? []
			let left = order.firstIndex(of: a.name) ?? order.count
			let right = order.firstIndex(of: b.name) ?? order.count
			return left == right ? a.name.localizedStandardCompare(b.name) == .orderedAscending : left < right
		}
	}
}

struct CaseGroup: Identifiable {
	let id: String
	let name: String
	let cases: [TrainerCase]

	static func group(_ cases: [TrainerCase], by key: KeyPath<TrainerCase, String>) -> [Self] {
		let grouped = Dictionary(grouping: cases) { $0[keyPath: key] }
		var seen = Set<String>()
		var keys = cases.map { $0[keyPath: key] }.filter { !$0.isEmpty && seen.insert($0).inserted }
		if grouped[""] != nil { keys.append("") }
		return keys.map { id in
			Self(id: id, name: id.isEmpty && keys.count > 1 ? "Other" : id, cases: grouped[id] ?? [])
		}
	}
}

struct AlgorithmGroup: Identifiable {
	let id: String
	let name: String
	private(set) var subgroups: [CaseGroup]
	let total: Int
	var cases: [TrainerCase] { subgroups.flatMap(\.cases) }

	init(group: CaseGroup) {
		id = group.id
		name = group.name
		subgroups = CaseGroup.group(group.cases, by: \.subgroupName)
		total = group.cases.count
	}

	func filtered(_ matches: (TrainerCase) -> Bool) -> Self? {
		var result = self
		let filtered = subgroups.compactMap { subgroup -> CaseGroup? in
			let cases = subgroup.cases.filter(matches)
			return cases.isEmpty ? nil : CaseGroup(id: subgroup.id, name: subgroup.name, cases: cases)
		}
		guard !filtered.isEmpty else { return nil }
		result.subgroups = filtered
		return result
	}
}

extension TrainerLearningState {
	var symbol: String {
		switch self {
		case .noData: "circle"
		case .notLearned: "circle.lefthalf.filled"
		case .learned: "checkmark.circle.fill"
		}
	}

	var color: Color {
		switch self {
		case .noData: Palette.secondaryText
		case .notLearned: Palette.yellow
		case .learned: Palette.chart
		}
	}
}

extension TrainerStore {
	func groups(in set: TrainerSet) -> [AlgorithmGroup] {
		let items = cases.filter { $0.set == set }.sorted(by: TrainerCase.precedes)
		return CaseGroup.group(items, by: \.groupName).map(AlgorithmGroup.init)
	}
}
