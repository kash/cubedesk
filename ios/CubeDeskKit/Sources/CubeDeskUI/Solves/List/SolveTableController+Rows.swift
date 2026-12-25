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
			header.configure(contents.sections[section], metrics: metrics)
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

	func configure(_ cell: SolveCell, at path: IndexPath) {
		guard let contents, let style, let metrics else { return }
		let solve = contents.solve(at: path)
		let details = style.details(solve, showsEvent: !contents.hasOneEvent, showsDate: !contents.isGroupedByDay)
		cell.configure(solve, details: details, style: style, metrics: metrics, thumbnails: thumbnails)
	}
}

extension SolveTableController: UITableViewDataSourcePrefetching {
	func tableView(_ tableView: UITableView, prefetchRowsAt paths: [IndexPath]) {
		for key in thumbnailKeys(at: paths) { thumbnails.prefetch(key) }
	}

	func tableView(_ tableView: UITableView, cancelPrefetchingForRowsAt paths: [IndexPath]) {
		for key in thumbnailKeys(at: paths) { thumbnails.cancelPrefetch(key) }
	}

	private func thumbnailKeys(at paths: [IndexPath]) -> [ScrambleThumbnails.Key] {
		guard let contents, let style, let metrics else { return [] }
		return paths.filter(contains).compactMap { contents.solve(at: $0).thumbnail(style: style, metrics: metrics) }
	}
}
