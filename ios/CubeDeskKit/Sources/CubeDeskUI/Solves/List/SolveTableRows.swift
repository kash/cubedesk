import CubeDeskCore
import UIKit

struct SolveTableRows {
	let contents: SolveListContents
	private var swipes: [(path: IndexPath, removesSection: Bool)] = []

	init(_ contents: SolveListContents) {
		self.contents = contents
	}

	var sectionCount: Int {
		contents.sections.count - swipes.count(where: \.removesSection)
	}

	private func source(for path: IndexPath) -> (path: IndexPath, removed: Int) {
		var source = path
		var removed = 0
		for swipe in swipes.reversed() {
			if swipe.removesSection {
				if swipe.path.section <= source.section { source.section += 1 }
			} else if swipe.path.section == source.section {
				removed += 1
				if swipe.path.row <= source.row { source.row += 1 }
			}
		}
		return (source, removed)
	}

	func section(at index: Int) -> SolveListContents.Section {
		if swipes.isEmpty { return contents.sections[index] }
		let (path, removed) = source(for: IndexPath(row: 0, section: index))
		let section = contents.sections[path.section]
		return .init(day: section.day, rows: section.rows.dropLast(removed))
	}

	func contains(_ path: IndexPath) -> Bool {
		(0..<sectionCount).contains(path.section) && (0..<section(at: path.section).rows.count).contains(path.row)
	}

	func index(of path: IndexPath) -> Int {
		contents.index(of: source(for: path).path)
	}

	func solve(at path: IndexPath) -> Solve {
		contents.solves[index(of: path)]
	}

	mutating func remove(at path: IndexPath, removingSection: Bool) {
		swipes.append((path, removingSection))
	}

	func applying(_ updated: SolveListContents, removing path: IndexPath) -> SolveTableRows? {
		var next = SolveTableRows(updated)
		if let swipe = swipes.first {
			guard swipe.path == path else { return nil }
			next.swipes = Array(swipes.dropFirst())
		}
		return next
	}

	var hasPendingSwipe: Bool { !swipes.isEmpty }
}
