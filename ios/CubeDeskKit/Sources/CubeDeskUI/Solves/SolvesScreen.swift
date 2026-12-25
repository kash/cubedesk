import CubeDeskCore
import SwiftUI

struct SolvesScreen: View {
	private enum Scope: Hashable {
		case current, everything
		case session(String)
	}

	private enum Page: Hashable {
		case sessions
	}

	@Environment(AppModel.self) private var model
	@State private var list = SolveListModel()
	@State private var scope = Scope.current
	@State private var path: [Page] = []

	var body: some View {
		NavigationStack(path: $path) {
			SolveListView(list: list, showStats: showStats) { listHeader }
				.safeAreaInset(edge: .bottom, spacing: 0) {
					if list.isSelecting { SelectionBar(list: list).transition(.move(edge: .bottom).combined(with: .opacity)) }
				}
				.screenHeader {
					SolvesHeader(
						list: list, session: session, openSessions: { path = [.sessions] }, showStats: showStats
					)
				}
				.toolbarVisibility(list.isSelecting ? .hidden : .automatic, for: .tabBar)
				.navigationDestination(for: Page.self) { _ in
					SessionsScreen { session in
						scope = session.map { isCurrent($0) ? .current : .session($0.id) } ?? .everything
						path = []
					}
				}
		}
		.onChange(of: session?.id, initial: true) { list.show(session: session?.id) }
		.onChange(of: model.library.currentSession?.id) {
			if let session, isCurrent(session) { scope = .current }
		}
	}

	private var session: Session? {
		switch scope {
		case .current: model.library.currentSession
		case .session(let id): model.library.session(id: id) ?? model.library.currentSession
		case .everything: nil
		}
	}

	private func isCurrent(_ session: Session) -> Bool {
		session.id == model.library.currentSession?.id
	}

	private func showStats() {
		model.showStats(for: SolveFilter(eventType: list.query.eventType, sessionID: session?.id))
	}

	@ViewBuilder private var listHeader: some View {
		VStack(alignment: .leading, spacing: 0) {
			if let session, !isCurrent(session) {
				Button("Use for new solves") {
					Haptics.shared.succeed()
					withAnimation(Motion.snappy) { model.library.switchSession(to: session.id) }
				}
				.buttonStyle(.secondary)
				.padding(.top, Spacing.s)
				.padding(.bottom, Spacing.m)
				.transition(.opacity)
			}
			if let contents = list.contents, contents.solves.isEmpty { message }
		}
		.padding(.horizontal, Spacing.margin)
	}

	@ViewBuilder private var message: some View {
		if list.query.isFiltering {
			SolveListMessage(title: "No solves match", action: "Clear filters", isPrimary: false) {
				withAnimation(Motion.snappy) { list.query.clearFilters() }
			}
		} else if model.library.isLoaded {
			SolveListMessage(title: "No solves here yet", action: "Start timing", isPrimary: true) {
				if let session, !isCurrent(session) { model.library.switchSession(to: session.id) }
				model.tab = .timer
			}
		}
	}
}
