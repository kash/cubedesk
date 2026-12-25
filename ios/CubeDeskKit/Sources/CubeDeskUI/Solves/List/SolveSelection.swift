import CubeDeskCore

struct SolveSelection: Hashable, Sendable {
	private(set) var isEverything = false
	private var exceptions: Set<String> = []

	func contains(_ id: String) -> Bool {
		isEverything != exceptions.contains(id)
	}

	func count(of total: Int) -> Int {
		isEverything ? max(0, total - exceptions.count) : exceptions.count
	}

	func ids(in solves: [Solve]) -> [String] {
		solves.lazy.map(\.id).filter(contains)
	}

	mutating func set(_ id: String, isSelected: Bool) {
		if isSelected == isEverything { exceptions.remove(id) } else { exceptions.insert(id) }
	}

	mutating func selectEverything() {
		isEverything = true
		exceptions = []
	}

	mutating func clear() {
		self = SolveSelection()
	}
}
