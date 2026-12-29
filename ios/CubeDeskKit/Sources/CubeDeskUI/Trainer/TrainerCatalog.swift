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
}

extension TrainerCase {
	var set: TrainerSet { TrainerSet(eventType: eventType, name: algoType) }
	var title: String { Int(name) == nil ? name : "\(algoType) \(name)" }
	var setups: [String] {
		if !scrambles.isEmpty { return scrambles }
		guard TrainerMoves.cubeSize(for: eventType) != nil, let inverse = TrainerMoves.inverse(solution) else { return [] }
		return [inverse]
	}
}

struct TrainerCatalog {
	private static let order = [
		"333": ["PLL", "OLL", "CMLL", "COLL", "ZBLL-T", "ZBLL-U", "ZBLL-L", "ZBLL-H", "ZBLL-PI", "ZBLL-S", "ZBLL-AS", "ELL", "CLL"],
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

	func current(_ id: String) -> TrainerSet? {
		sets.first { $0.id == id } ?? sets.first { $0.id == "333/OLL" } ?? sets.first
	}
}

enum TrainerFilter: String, CaseIterable {
	case all = "All", favorites = "Favorites", learning = "Learning", learned = "Learned", untracked = "Not tracked"

	func includes(_ item: TrainerCase) -> Bool {
		switch self {
		case .all: true
		case .favorites: item.isFavorite
		case .learning: item.learningState == .learning
		case .learned: item.learningState == .learned
		case .untracked: item.learningState == .notStarted
		}
	}
}

extension TrainerLearningState {
	var symbol: String {
		switch self {
		case .notStarted: "circle"
		case .learning: "circle.lefthalf.filled"
		case .learned: "checkmark.circle.fill"
		}
	}

	var color: Color {
		switch self {
		case .notStarted: Palette.secondaryText
		case .learning: Palette.yellow
		case .learned: Palette.chart
		}
	}
}
