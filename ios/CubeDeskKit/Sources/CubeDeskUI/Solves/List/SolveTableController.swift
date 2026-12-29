import CubeDeskCore
import SwiftUI
import UIKit

final class SolveTableController: UITableViewController {
	private static let anchorDistance = 500

	var actions: SolveTableActions?
	var onSelect: ((String, Bool) -> Void)?

	private let headerHost = UIHostingController(rootView: AnyView(EmptyView()))
	private let headerContainer = UIView()
	private var headerHeight: CGFloat = 0
	private(set) var rows: SolveTableRows?
	private(set) var style: SolveRowStyle?
	private(set) var metrics: SolveRowMetrics?
	private var selection = SolveSelection()
	let thumbnails = ScrambleThumbnails()

	init() {
		super.init(style: .plain)
		registerForTraitChanges([UITraitPreferredContentSizeCategory.self]) { (self: Self, _) in
			if self.updateMetrics() { self.tableView.reloadData() }
		}
	}

	required init?(coder: NSCoder) {
		nil
	}

	override func viewDidLoad() {
		super.viewDidLoad()
		tableView.backgroundColor = .clear
		tableView.register(SolveCell.self, forCellReuseIdentifier: SolveCell.identifier)
		tableView.register(SolveDayHeader.self, forHeaderFooterViewReuseIdentifier: SolveDayHeader.identifier)
		tableView.separatorStyle = .none
		tableView.sectionHeaderTopPadding = 0
		tableView.estimatedRowHeight = 0
		tableView.estimatedSectionHeaderHeight = 0
		tableView.allowsMultipleSelectionDuringEditing = true
		tableView.cellLayoutMarginsFollowReadableWidth = false
		tableView.indicatorStyle = .white
		tableView.contentInsetAdjustmentBehavior = .never
		tableView.prefetchDataSource = self

		addChild(headerHost)
		headerHost.view.backgroundColor = .clear
		headerHost.safeAreaRegions = []
		headerContainer.addSubview(headerHost.view)
		headerHost.didMove(toParent: self)
		tableView.tableHeaderView = headerContainer
	}

	override func viewDidLayoutSubviews() {
		super.viewDidLayoutSubviews()
		layoutHeader()
	}

	func setBottomInset(_ inset: CGFloat) {
		if tableView.contentInset.bottom == inset { return }
		tableView.contentInset.bottom = inset
		tableView.verticalScrollIndicatorInsets.bottom = inset
	}

	func setHeader(_ header: AnyView) {
		headerHost.rootView = AnyView(
			header
				.fixedSize(horizontal: false, vertical: true)
				.onGeometryChange(for: CGFloat.self, of: \.size.height) { [weak self] height in
					self?.headerHeight = height
					self?.layoutHeader()
				}
				.frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
		)
	}

	func show(_ contents: SolveListContents?, style: SolveRowStyle) {
		let isNewStyle = style != self.style
		self.style = style
		let previous = rows?.contents
		guard contents !== previous else {
			if isNewStyle { refreshVisibleRows() }
			return
		}
		if let old = rows, let contents, old.contents.query == contents.query {
			if let path = contents.removedRow(since: old.contents), let next = old.applying(contents, removing: path) {
				rows = next
				if !old.hasPendingSwipe {
					removeRow(at: path, removingSection: old.section(at: path.section).rows.count == 1)
				}
				if isNewStyle || old.contents.hasOneEvent != contents.hasOneEvent { refreshVisibleRows() }
			} else {
				replace(old, with: contents)
			}
		} else {
			rows = contents.map(SolveTableRows.init)
			updateMetrics()
			tableView.reloadData()
			layoutHeader()
			if previous != nil {
				tableView.layoutIfNeeded()
				scrollToStart()
			}
		}
	}

	func setSelection(_ selection: SolveSelection, isSelecting: Bool) {
		self.selection = selection
		if isEditing != isSelecting { setEditing(isSelecting, animated: true) }
		if !isSelecting { return }
		for path in tableView.indexPathsForVisibleRows ?? [] {
			if let cell = tableView.cellForRow(at: path) { syncSelection(of: cell, at: path) }
		}
	}

	@discardableResult
	private func updateMetrics() -> Bool {
		let metrics = SolveRowMetrics(isGroupedByDay: rows?.contents.isGroupedByDay != false, traits: traitCollection)
		if metrics == self.metrics { return false }
		self.metrics = metrics
		tableView.rowHeight = metrics.rowHeight
		tableView.sectionHeaderHeight = metrics.headerHeight
		return true
	}

	private func layoutHeader() {
		let size = CGSize(width: tableView.bounds.width, height: headerHeight)
		if headerContainer.frame.size != size {
			headerContainer.frame.size = size
			tableView.tableHeaderView = headerContainer
		}
		let insets = tableView.safeAreaInsets
		headerHost.view.frame = CGRect(
			x: insets.left, y: 0, width: size.width - insets.left - insets.right, height: size.height
		)
	}

	private func scrollToStart() {
		tableView.setContentOffset(CGPoint(x: 0, y: -tableView.adjustedContentInset.top), animated: false)
	}

	func swipeDelete(_ solve: Solve, at path: IndexPath) -> Bool {
		guard let current = rows, current.contains(path), current.solve(at: path).id == solve.id,
			actions?.delete(solve) == true else { return false }
		let removingSection = current.section(at: path.section).rows.count == 1
		rows?.remove(at: path, removingSection: removingSection)
		removeRow(at: path, removingSection: removingSection)
		return true
	}

	private func removeRow(at path: IndexPath, removingSection: Bool) {
		let update = {
			if removingSection {
				self.tableView.deleteSections(IndexSet(integer: path.section), with: .automatic)
			} else {
				self.tableView.deleteRows(at: [path], with: .automatic)
			}
		}
		if UIAccessibility.isReduceMotionEnabled { UIView.performWithoutAnimation(update) } else { update() }
		if !removingSection, let rows, let metrics,
			let header = tableView.headerView(forSection: path.section) as? SolveDayHeader {
			header.configure(rows.section(at: path.section), metrics: metrics)
		}
	}

	private func replace(_ old: SolveTableRows, with new: SolveListContents) {
		var positions: [String: CGFloat] = [:]
		let visible = (tableView.indexPathsForVisibleRows ?? []).filter(old.contains)
		for path in visible {
			let id = old.solve(at: path).id
			positions[id] = tableView.rectForRow(at: path).minY - tableView.contentOffset.y
		}
		let anchor = isAtStart ? nil : visible.lazy.compactMap { path in
			new.path(of: old.solve(at: path), near: old.index(of: path), within: Self.anchorDistance)
				.map { (path: $0, position: positions[old.solve(at: path).id] ?? 0) }
		}.first

		rows = SolveTableRows(new)
		updateMetrics()
		tableView.reloadData()
		layoutHeader()
		tableView.layoutIfNeeded()
		if let anchor {
			let offset = tableView.rectForRow(at: anchor.path).minY - anchor.position
			tableView.contentOffset.y = min(max(offset, -tableView.adjustedContentInset.top), endOffset)
			tableView.layoutIfNeeded()
		}
		if view.window != nil, !UIAccessibility.isReduceMotionEnabled { animateRows(from: positions, in: new) }
	}

	private func animateRows(from positions: [String: CGFloat], in contents: SolveListContents) {
		var moves: [(cell: UITableViewCell, distance: CGFloat?)] = []
		for path in tableView.indexPathsForVisibleRows ?? [] {
			guard let cell = tableView.cellForRow(at: path) else { continue }
			let id = contents.solve(at: path).id
			let position = cell.frame.minY - tableView.contentOffset.y
			moves.append((cell, positions[id].map { $0 - position }))
		}
		guard let lastKnown = moves.lastIndex(where: { $0.distance != nil }) else { return }
		for index in moves.indices {
			if let distance = moves[index].distance ?? (index > lastKnown ? moves[lastKnown].distance : nil) {
				moves[index].cell.transform = CGAffineTransform(translationX: 0, y: distance)
			} else {
				moves[index].cell.alpha = 0
				tableView.sendSubviewToBack(moves[index].cell)
			}
		}
		UIView.animate(springDuration: 0.4, bounce: 0, options: .allowUserInteraction) {
			for move in moves {
				move.cell.transform = .identity
				move.cell.alpha = 1
			}
		}
	}

	private var isAtStart: Bool {
		tableView.contentOffset.y + tableView.adjustedContentInset.top < headerContainer.frame.height + 1
	}

	private var endOffset: CGFloat {
		let height = tableView.contentSize.height + tableView.adjustedContentInset.bottom - tableView.bounds.height
		return max(height, -tableView.adjustedContentInset.top)
	}

	private func refreshVisibleRows() {
		guard let rows else { return }
		for path in (tableView.indexPathsForVisibleRows ?? []).filter(rows.contains) {
			if let cell = tableView.cellForRow(at: path) as? SolveCell { configure(cell, at: path) }
		}
	}

	func syncSelection(of cell: UITableViewCell, at path: IndexPath) {
		guard let rows, rows.contains(path) else { return }
		let shouldBeSelected = selection.contains(rows.solve(at: path).id)
		if shouldBeSelected == cell.isSelected { return }
		if shouldBeSelected {
			tableView.selectRow(at: path, animated: false, scrollPosition: .none)
		} else {
			tableView.deselectRow(at: path, animated: false)
		}
	}
}
