import CubeDeskCore
import SwiftUI

struct SolvesScreen: View {
	@Environment(AppModel.self) private var model
	@State private var list: SolveListModel
	@State private var isManaging = false
	@State private var isCreating = false
	@State private var safeAreaBottom: CGFloat = 0

	private var bottomInset: CGFloat {
		list.isSelecting ? max(safeAreaBottom, SelectionBar.height + Spacing.xl) : safeAreaBottom
	}

	init(filter: SolveFilter) {
		_list = State(initialValue: SolveListModel(filter: filter))
	}

	var body: some View {
		SolveListView(list: list, bottomInset: bottomInset) { listHeader }
			.ignoresSafeArea(edges: [.horizontal, .bottom])
			.overlay { message }
			.overlay(alignment: .bottom) { undoBar }
			.overlay(alignment: .bottom) { selectionBar }
			.onGeometryChange(for: CGFloat.self, of: \.safeAreaInsets.bottom) { safeAreaBottom = $0 }
			.background { TabBarFader(isHidden: list.isSelecting) }
			.background { Backdrop() }
			.navigationTitle(selectionTitle)
			.navigationBarTitleDisplayMode(.inline)
			.toolbar {
				SolvesHeader(list: list, session: session, openSessions: { isManaging = true }, create: { isCreating = true })
			}
			.sheet(isPresented: $isCreating) {
				NewSessionSheet { list.scope = .current }
			}
			.navigationDestination(isPresented: $isManaging) {
				SessionsScreen { session in
					list.scope = session.map { isCurrent($0) ? .current : .session($0.id) } ?? .everything
					isManaging = false
				}
			}
	}

	private var selectionTitle: String {
		guard list.isSelecting else { return "" }
		return list.selectedCount == 0 ? "Select solves" : "\(CountText.number(list.selectedCount)) selected"
	}

	private var session: Session? { list.session(in: model.library) }

	private func isCurrent(_ session: Session) -> Bool {
		session.id == model.library.currentSession?.id
	}

	private func showStats() {
		let events = list.contents?.events ?? []
		let event = list.query.eventType ?? (events.count == 1 ? events.first : nil)
		model.showStats(for: SolveFilter(eventType: event, sessionID: session?.id))
	}

	@ViewBuilder private var undoBar: some View {
		if let deletion = list.deletion {
			UndoBar(count: deletion.ids.count, undo: list.undoDelete) {
				list.finishDeletion(in: model.library)
			}
		}
	}

	@ViewBuilder private var selectionBar: some View {
		if list.isSelecting {
			SelectionBar(list: list)
				.frame(height: bottomInset, alignment: .top)
				.background(Palette.canvas)
				.ignoresSafeArea(edges: .bottom)
				.transition(.opacity)
		}
	}

	@ViewBuilder private var listHeader: some View {
		VStack(spacing: Spacing.s) {
			if let session, !isCurrent(session), !list.isSelecting, list.contents?.solves.isEmpty == false {
				SessionSwitch(current: model.library.currentSession?.displayName) {
					Haptics.shared.succeed()
					withAnimation(Motion.snappy) { model.library.switchSession(to: session.id) }
				}
				.padding(.top, Spacing.s)
				.transition(.opacity)
			}
			if let contents = list.contents, !contents.solves.isEmpty || list.query.isFiltering {
				SolvesSummary(list: list, contents: contents, showStats: showStats)
			}
		}
		.padding(.horizontal, Spacing.margin)
		.padding(.bottom, list.query.order.isByDate ? 0 : Spacing.s)
	}

	@ViewBuilder private var message: some View {
		if let contents = list.contents, contents.solves.isEmpty {
			if list.query.isFiltering {
				SolvesMessage(title: "No solves match") {}
			} else if model.library.isLoaded {
				EmptySession(isCurrent: session.map(isCurrent) ?? true) {
					if let session, !isCurrent(session) { model.library.switchSession(to: session.id) }
					model.tab = .timer
				}
			} else {
				ProgressView()
			}
		}
	}
}

private struct EmptySession: View {
	let isCurrent: Bool
	let start: () -> Void
	@Environment(AppModel.self) private var model
	@Environment(\.verticalSizeClass) private var height

	var body: some View {
		VStack(spacing: Spacing.m) {
			EventIcon(event: model.settings.currentEvent, size: height == .compact ? 38 : 56, isLit: true)
			Text("No solves yet")
				.font(.system(.title3, weight: .semibold))
				.foregroundStyle(Palette.text)
			Button(action: start) {
				Label(isCurrent ? "Start timing" : "Switch and start timing", systemImage: "stopwatch")
					.font(.system(.subheadline, weight: .medium))
					.foregroundStyle(Palette.text)
					.padding(.horizontal, Spacing.l)
					.frame(minHeight: ControlHeight.compact)
					.background(Palette.raised, in: .capsule)
			}
			.buttonStyle(PressFadeStyle())
		}
		.padding(.horizontal, Spacing.margin)
	}
}
