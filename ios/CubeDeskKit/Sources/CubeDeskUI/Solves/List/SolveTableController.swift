import CubeDeskCore
import SwiftUI
import UIKit

final class SolveTableController: UITableViewController {
	private static let anchorDistance = 500

	var actions: SolveTableActions?
	var onSelect: ((String, Bool) -> Void)?

	private let headerHost = UIHostingController(rootView: AnyView(EmptyView()))
	private let headerContainer = UIView()
	private let averageLabel = TraceAverageLabel()
	private var headerHeight: CGFloat = 0
	private(set) var contents: SolveListContents?
	private(set) var style: SolveRowStyle?
	private(set) var metrics: SolveRowMetrics?
	private var selection = SolveSelection()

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
		if #available(iOS 26, *) { tableView.topEdgeEffect.style = .soft }

		addChild(headerHost)
		headerHost.view.backgroundColor = .clear
		headerHost.safeAreaRegions = []
		headerContainer.addSubview(headerHost.view)
		headerHost.didMove(toParent: self)
		tableView.tableHeaderView = headerContainer
		averageLabel.addAction(UIAction { [weak self] _ in self?.actions?.showStats() }, for: .touchUpInside)
		tableView.addSubview(averageLabel)
	}

	override func viewDidLayoutSubviews() {
		super.viewDidLayoutSubviews()
		if updateMetrics() { tableView.reloadData() }
		layoutHeader()
		updateTopEdge()
	}

	func setInsets(_ insets: UIEdgeInsets) {
		let system = view.window?.safeAreaInsets ?? .zero
		let extra = UIEdgeInsets(
			top: insets.top - system.top, left: 0, bottom: insets.bottom - system.bottom, right: 0
		)
		if additionalSafeAreaInsets != extra { additionalSafeAreaInsets = extra }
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
		let previous = self.contents
		guard contents !== previous else {
			if isNewStyle {
				if updateMetrics() { tableView.reloadData() } else { refreshVisibleRows() }
			}
			return
		}
		if let previous, let contents, previous.query == contents.query {
			replace(previous, with: contents)
		} else {
			self.contents = contents
			updateMetrics()
			tableView.reloadData()
			layoutHeader()
			if previous != nil { scrollToStart() }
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
		guard let style, tableView.bounds.width > 0 else { return false }
		let metrics = SolveRowMetrics(
			contents: contents, decimals: style.decimals, bounds: tableView.bounds, insets: tableView.safeAreaInsets,
			traits: traitCollection
		)
		if metrics == self.metrics { return false }
		self.metrics = metrics
		tableView.rowHeight = metrics.rowHeight
		tableView.sectionHeaderHeight = metrics.headerHeight
		return true
	}

	private func layoutHeader() {
		guard let metrics else { return }
		let average = contents.flatMap { $0.solves.count > 1 ? $0.scale.referencePosition : nil }
		averageLabel.isHidden = average == nil
		if let average, let contents {
			let time = contents.hasOneEvent ? contents.scale.references.values.first : nil
			averageLabel.show(
				time.map { TimeFormat.string($0, decimals: style?.decimals ?? 2) },
				name: contents.scale.averageOf100 == nil ? "average" : "ao100", metrics: metrics
			)
			let half = averageLabel.bounds.width / 2
			let end = tableView.bounds.width - tableView.safeAreaInsets.right - Spacing.s
			averageLabel.center.x = min(max(metrics.x(average), metrics.trace.lowerBound + half), end - half)
		}
		let space = metrics.headerHeight == 0 && average != nil ? averageLabel.bounds.height + Spacing.s : 0
		let size = CGSize(width: tableView.bounds.width, height: headerHeight + space)
		if headerContainer.frame.size != size {
			headerContainer.frame.size = size
			tableView.tableHeaderView = headerContainer
		}
		averageLabel.center.y = size.height + metrics.headerHeight - averageLabel.bounds.height / 2
		tableView.bringSubviewToFront(averageLabel)
		let insets = tableView.safeAreaInsets
		headerHost.view.frame = CGRect(
			x: insets.left, y: 0, width: size.width - insets.left - insets.right, height: headerHeight
		)
	}

	private func scrollToStart() {
		tableView.setContentOffset(CGPoint(x: 0, y: -tableView.adjustedContentInset.top), animated: false)
	}

	private func replace(_ old: SolveListContents, with new: SolveListContents) {
		var positions: [String: CGFloat] = [:]
		var shapes: [String: SolveTraceView.Shape] = [:]
		let visible = (tableView.indexPathsForVisibleRows ?? []).filter(contains)
		for path in visible {
			let id = old.solve(at: path).id
			positions[id] = tableView.rectForRow(at: path).minY - tableView.contentOffset.y
			shapes[id] = (tableView.cellForRow(at: path) as? SolveCell)?.trace.shape
		}
		let anchor = isAtStart ? nil : visible.lazy.compactMap { path in
			new.path(of: old.solve(at: path), near: old.index(of: path), within: Self.anchorDistance)
				.map { (path: $0, position: positions[old.solve(at: path).id] ?? 0) }
		}.first

		contents = new
		updateMetrics()
		tableView.reloadData()
		layoutHeader()
		tableView.layoutIfNeeded()
		if let anchor {
			let offset = tableView.rectForRow(at: anchor.path).minY - anchor.position
			tableView.contentOffset.y = min(max(offset, -tableView.adjustedContentInset.top), endOffset)
			tableView.layoutIfNeeded()
		}
		updateTopEdge()
		if view.window == nil || UIAccessibility.isReduceMotionEnabled { return }
		animateRows(from: positions, shapes, in: new)
		if let newest = new.newestID, newest != old.newestID, old.newestID != nil, new.solves.count > old.solves.count {
			celebrateArrival(of: newest, in: new)
		}
	}

	private func animateRows(
		from positions: [String: CGFloat], _ shapes: [String: SolveTraceView.Shape], in contents: SolveListContents
	) {
		var moves: [(cell: SolveCell, distance: CGFloat?)] = []
		for path in tableView.indexPathsForVisibleRows ?? [] {
			guard let cell = tableView.cellForRow(at: path) as? SolveCell else { continue }
			let id = contents.solve(at: path).id
			let position = cell.frame.minY - tableView.contentOffset.y
			moves.append((cell, positions[id].map { $0 - position }))
			if let shape = shapes[id] { cell.trace.move(from: shape) }
		}
		guard let lastKnown = moves.lastIndex(where: { $0.distance != nil }) else { return }
		for index in moves.indices {
			if let distance = moves[index].distance ?? (index > lastKnown ? moves[lastKnown].distance : nil) {
				moves[index].cell.transform = CGAffineTransform(translationX: 0, y: distance)
			} else {
				moves[index].cell.alpha = 0
			}
		}
		UIView.animate(springDuration: 0.4, bounce: 0, options: .allowUserInteraction) {
			for move in moves {
				move.cell.transform = .identity
				move.cell.alpha = 1
			}
		}
	}

	private func celebrateArrival(of id: String, in contents: SolveListContents) {
		guard let path = tableView.indexPathsForVisibleRows?.first, contents.solve(at: path).id == id else { return }
		(tableView.cellForRow(at: path) as? SolveCell)?.trace.arrive()
		let index = contents.index(of: path) + 1
		guard contents.solves.indices.contains(index),
			let next = contents.path(of: contents.solves[index], near: index, within: 1)
		else { return }
		(tableView.cellForRow(at: next) as? SolveCell)?.trace.leadToArrival()
	}

	private var isAtStart: Bool {
		tableView.contentOffset.y + tableView.adjustedContentInset.top < headerContainer.frame.height + 1
	}

	private var endOffset: CGFloat {
		let height = tableView.contentSize.height + tableView.adjustedContentInset.bottom - tableView.bounds.height
		return max(height, -tableView.adjustedContentInset.top)
	}

	private func refreshVisibleRows() {
		for path in (tableView.indexPathsForVisibleRows ?? []).filter(contains) {
			if let cell = tableView.cellForRow(at: path) as? SolveCell { configure(cell, at: path) }
		}
		layoutHeader()
	}

	func contains(_ path: IndexPath) -> Bool {
		guard let contents, contents.sections.indices.contains(path.section) else { return false }
		return path.row < contents.sections[path.section].rows.count
	}

	func syncSelection(of cell: UITableViewCell, at path: IndexPath) {
		guard let contents, contains(path) else { return }
		let shouldBeSelected = selection.contains(contents.solve(at: path).id)
		if shouldBeSelected == cell.isSelected { return }
		if shouldBeSelected {
			tableView.selectRow(at: path, animated: false, scrollPosition: .none)
		} else {
			tableView.deselectRow(at: path, animated: false)
		}
	}
}
