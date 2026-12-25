import CubeDeskCore
import SwiftUI

struct SolvesScreen: View {
	private enum Page: Hashable {
		case sessions
	}

	@Environment(AppModel.self) private var model
	@State private var list = SolveListModel()
	@State private var path: [Page] = []
	@State private var bottomInset: CGFloat = 0

	var body: some View {
		NavigationStack(path: $path) {
			SolveListView(list: list, bottomInset: bottomInset) { listHeader }
				.ignoresSafeArea(edges: [.horizontal, .bottom])
				.overlay { message }
				.overlay(alignment: .bottom) { undoBar }
				.overlay(alignment: .bottom) { selectionBar }
				.onGeometryChange(for: CGFloat.self, of: \.safeAreaInsets.bottom) { bottomInset = $0 }
				.background { TabBarFader(isHidden: list.isSelecting) }
				.screenHeader {
					SolvesHeader(
						list: list, session: session, openSessions: { path = [.sessions] }, showStats: showStats
					)
				}
				.navigationDestination(for: Page.self) { _ in
					SessionsScreen { session in
						list.scope = session.map { isCurrent($0) ? .current : .session($0.id) } ?? .everything
						path = []
					}
				}
		}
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
			UndoBar(count: deletion.ids.count) { list.undoDelete() }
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
			if let session, !isCurrent(session), !list.isSelecting {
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
				SolvesMessage(title: "Your solves will show up here") {
					Button("Start timing") {
						if let session, !isCurrent(session) { model.library.switchSession(to: session.id) }
						model.tab = .timer
					}
					.buttonStyle(.outline)
				}
			} else {
				ProgressView()
			}
		}
	}
}
