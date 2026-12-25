import CubeDeskCore
import UIKit

extension SolveTableController {
	override func numberOfSections(in tableView: UITableView) -> Int {
		contents?.sections.count ?? 0
	}

	override func tableView(_ tableView: UITableView, numberOfRowsInSection section: Int) -> Int {
		contents?.sections[section].rows.count ?? 0
	}

	override func tableView(_ tableView: UITableView, cellForRowAt path: IndexPath) -> UITableViewCell {
		let cell = tableView.dequeueReusableCell(withIdentifier: SolveCell.identifier, for: path)
		if let cell = cell as? SolveCell { configure(cell, at: path) }
		return cell
	}

	override func tableView(_ tableView: UITableView, viewForHeaderInSection section: Int) -> UIView? {
		guard let contents, let metrics, contents.isGroupedByDay else { return nil }
		let view = tableView.dequeueReusableHeaderFooterView(withIdentifier: SolveDayHeader.identifier)
		if let header = view as? SolveDayHeader {
			let rows = contents.sections[section].rows
			header.configure(contents.sections[section], shape: shape(before: rows.lowerBound), metrics: metrics)
			header.show(time: contents.solves[rows.lowerBound].startedAt)
		}
		return view
	}

	override func tableView(_ tableView: UITableView, willDisplay cell: UITableViewCell, forRowAt path: IndexPath) {
		if isEditing { syncSelection(of: cell, at: path) }
	}

	override func tableView(_ tableView: UITableView, didSelectRowAt path: IndexPath) {
		guard let solve = contents?.solve(at: path) else { return }
		if isEditing {
			onSelect?(solve.id, true)
		} else {
			tableView.deselectRow(at: path, animated: true)
			actions?.open(solve)
		}
	}

	override func tableView(_ tableView: UITableView, didDeselectRowAt path: IndexPath) {
		guard isEditing, let solve = contents?.solve(at: path) else { return }
		onSelect?(solve.id, false)
	}

	override func tableView(
		_ tableView: UITableView, shouldBeginMultipleSelectionInteractionAt path: IndexPath
	) -> Bool {
		isEditing
	}

	override func scrollViewDidScroll(_ scrollView: UIScrollView) {
		updateTopEdge()
	}

	func configure(_ cell: SolveCell, at path: IndexPath) {
		guard let contents, let style, let metrics else { return }
		let solve = contents.solve(at: path)
		cell.configure(
			solve, style: style, showsEvent: !contents.hasOneEvent, shape: shape(at: path),
			isNewest: solve.id == contents.newestID, metrics: metrics
		)
	}

	func updateTopEdge() {
		guard let metrics, let contents else { return }
		let top = tableView.contentOffset.y + tableView.safeAreaInsets.top
		let edge = top + metrics.headerHeight
		for case let cell as SolveCell in tableView.visibleCells {
			let start = cell.frame.midY - metrics.timeFont.capHeight / 2
			cell.setWordsAlpha(min(1, max(0, (start - edge + 14) / 18)))
		}
		if metrics.headerHeight == 0 { return }
		var checked = -1
		for path in tableView.indexPathsForVisibleRows ?? [] where path.section != checked {
			checked = path.section
			guard let header = tableView.headerView(forSection: path.section) as? SolveDayHeader else { continue }
			let section = tableView.rect(forSection: path.section)
			let hidden = max(0, top - (section.maxY - metrics.headerHeight))
			header.setPinned(section.minY < top - 0.5, wordsAlpha: max(0, 1 - hidden / 24))
			let rows = contents.sections[path.section].rows
			let passed = Int(max(0, top - section.minY + metrics.rowHeight * 0.3) / metrics.rowHeight)
			header.show(time: contents.solves[min(rows.lowerBound + passed, rows.upperBound - 1)].startedAt)
		}
	}

	private func shape(at path: IndexPath) -> SolveTraceView.Shape {
		guard let contents, let metrics else { return SolveTraceView.Shape() }
		let index = contents.index(of: path)
		let rows = contents.sections[path.section].rows
		let middle = metrics.rowHeight / 2
		let above = index == rows.lowerBound ? metrics.headerHeight : 0
		let below = index == rows.upperBound - 1 ? metrics.headerHeight : 0
		guard let here = point(at: index, y: middle) else { return SolveTraceView.Shape(average: averageX) }
		return SolveTraceView.Shape(
			above: point(at: index - 1, y: -middle - above), here: here,
			below: point(at: index + 1, y: metrics.rowHeight + middle + below), average: averageX
		)
	}

	private func shape(before index: Int) -> SolveTraceView.Shape {
		guard let metrics, index > 0 else { return SolveTraceView.Shape() }
		let middle = metrics.rowHeight / 2
		return SolveTraceView.Shape(
			above: point(at: index - 1, y: -middle), here: nil,
			below: point(at: index, y: metrics.headerHeight + middle), average: averageX
		)
	}

	private var averageX: CGFloat? {
		guard let contents, contents.solves.count > 1 else { return nil }
		return contents.scale.referencePosition.flatMap { metrics?.x($0) }
	}

	private func point(at index: Int, y: CGFloat) -> CGPoint? {
		guard let metrics, let position = contents?.position(at: index) else { return nil }
		return CGPoint(x: metrics.x(position), y: y)
	}
}
