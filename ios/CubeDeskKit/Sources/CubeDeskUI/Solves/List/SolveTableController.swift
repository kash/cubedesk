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
	private(set) var contents: SolveListContents?
	private var style: SolveRowStyle?
	private var metrics: SolveRowMetrics?
	private var selection = SolveSelection()

	init() {
		super.init(style: .plain)
		clearsSelectionOnViewWillAppear = true
		registerForTraitChanges([UITraitPreferredContentSizeCategory.self]) { (self: Self, _) in
			self.updateMetrics()
			self.tableView.reloadData()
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
		tableView.separatorColor = UIColor(Palette.line)
		tableView.sectionHeaderTopPadding = 0
		tableView.estimatedRowHeight = 0
		tableView.estimatedSectionHeaderHeight = 0
		tableView.allowsMultipleSelectionDuringEditing = true
		tableView.cellLayoutMarginsFollowReadableWidth = false
		tableView.keyboardDismissMode = .onDrag

		addChild(headerHost)
		headerHost.view.backgroundColor = .clear
		headerHost.safeAreaRegions = []
		headerContainer.addSubview(headerHost.view)
		headerHost.didMove(toParent: self)
		tableView.tableHeaderView = headerContainer
	}

	override func viewWillAppear(_ animated: Bool) {
		super.viewWillAppear(animated)
		refreshVisibleRows()
	}

	override func viewSafeAreaInsetsDidChange() {
		super.viewSafeAreaInsetsDidChange()
		tableView.separatorInset.left = view.safeAreaInsets.left + Spacing.l
		tableView.separatorInset.right = view.safeAreaInsets.right
	}

	override func viewDidLayoutSubviews() {
		super.viewDidLayoutSubviews()
		layoutHeader()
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
		let layoutChanged = style.showsDetails != self.style?.showsDetails || style.font != self.style?.font
			|| style.isGroupedByDay != self.style?.isGroupedByDay
		self.style = style
		if layoutChanged { updateMetrics() }

		let previous = self.contents
		guard contents !== previous || layoutChanged else {
			if isNewStyle { refreshVisibleRows() }
			return
		}
		if layoutChanged || contents == nil || previous?.query != contents?.query {
			self.contents = contents
			tableView.reloadData()
			if previous != nil { scrollToStart() }
		} else if let previous, let contents {
			replace(previous, with: contents)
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

	private func updateMetrics() {
		guard let style else { return }
		let metrics = SolveRowMetrics(font: style.font, showsDetails: style.showsDetails, traits: traitCollection)
		self.metrics = metrics
		tableView.rowHeight = metrics.height
		let headerFont = SolveDayHeader.font(.semibold, traitCollection)
		tableView.sectionHeaderHeight = style.isGroupedByDay
			? (headerFont.lineHeight + SolveDayHeader.padding * 2).rounded(.up) : 0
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

	private func replace(_ old: SolveListContents, with new: SolveListContents) {
		let visible = (tableView.indexPathsForVisibleRows ?? []).filter(contains)
		var positions: [String: CGFloat] = [:]
		for path in visible {
			positions[old.solve(at: path).id] = tableView.rectForRow(at: path).minY - tableView.contentOffset.y
		}
		let anchor = isAtStart ? nil : visible.lazy.compactMap { path in
			let index = old.sections[path.section].rows.lowerBound + path.row
			return new.path(of: old.solve(at: path), near: index, within: Self.anchorDistance)
				.map { (path: $0, position: positions[old.solve(at: path).id] ?? 0) }
		}.first

		contents = new
		tableView.reloadData()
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
			let position = cell.frame.minY - tableView.contentOffset.y
			moves.append((cell, positions[contents.solve(at: path).id].map { $0 - position }))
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

	private var isAtStart: Bool {
		tableView.contentOffset.y + tableView.adjustedContentInset.top < headerHeight
	}

	private var endOffset: CGFloat {
		let height = tableView.contentSize.height + tableView.adjustedContentInset.bottom - tableView.bounds.height
		return max(height, -tableView.adjustedContentInset.top)
	}

	private func refreshVisibleRows() {
		guard let contents, let style, let metrics else { return }
		let visible = (tableView.indexPathsForVisibleRows ?? []).filter(contains)
		for path in visible {
			let cell = tableView.cellForRow(at: path) as? SolveCell
			cell?.configure(contents.solve(at: path), style: style, metrics: metrics)
		}
		if !contents.isGroupedByDay { return }
		for section in Set(visible.map(\.section)) {
			let header = tableView.headerView(forSection: section) as? SolveDayHeader
			header?.configure(contents.sections[section], traits: traitCollection)
		}
	}

	private func contains(_ path: IndexPath) -> Bool {
		guard let contents, contents.sections.indices.contains(path.section) else { return false }
		return path.row < contents.sections[path.section].rows.count
	}

	private func syncSelection(of cell: UITableViewCell, at path: IndexPath) {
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

extension SolveTableController {
	override func numberOfSections(in tableView: UITableView) -> Int {
		contents?.sections.count ?? 0
	}

	override func tableView(_ tableView: UITableView, numberOfRowsInSection section: Int) -> Int {
		contents?.sections[section].rows.count ?? 0
	}

	override func tableView(_ tableView: UITableView, cellForRowAt path: IndexPath) -> UITableViewCell {
		let cell = tableView.dequeueReusableCell(withIdentifier: SolveCell.identifier, for: path)
		if let cell = cell as? SolveCell, let contents, let style, let metrics {
			cell.configure(contents.solve(at: path), style: style, metrics: metrics)
		}
		return cell
	}

	override func tableView(_ tableView: UITableView, viewForHeaderInSection section: Int) -> UIView? {
		guard let contents, contents.isGroupedByDay else { return nil }
		let view = tableView.dequeueReusableHeaderFooterView(withIdentifier: SolveDayHeader.identifier)
		(view as? SolveDayHeader)?.configure(contents.sections[section], traits: traitCollection)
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
}
