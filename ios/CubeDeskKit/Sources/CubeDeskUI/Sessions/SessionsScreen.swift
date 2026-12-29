import CubeDeskCore
import SwiftUI

struct SessionsScreen: View {
	var allowsAll = true
	let onSelect: (Session?) -> Void
	@Environment(AppModel.self) private var model
	@Environment(\.dismiss) private var dismiss
	@State private var action: SessionAction?
	@State private var isCreating = false
	@State private var search = ""

	var body: some View {
		List {
			Group {
				if allowsAll, search.isEmpty { everything }
				let sessions = sessions
				ForEach(Array(sessions.enumerated()), id: \.element.id) { index, session in
					row(session, before: index + 1 < sessions.count ? sessions[index + 1] : nil)
				}
				.onMove(perform: move)
				.moveDisabled(!search.isEmpty || sessions.count < 2)
				if sessions.isEmpty, !search.isEmpty {
					Text("No sessions match")
						.font(.system(.body))
						.foregroundStyle(Palette.secondaryText)
						.padding(.horizontal, Spacing.margin)
						.padding(.vertical, Spacing.l)
				}
			}
			.listRowInsets(EdgeInsets())
			.listRowBackground(Color.clear)
			.listRowSeparator(.hidden)
		}
		.listStyle(.plain)
		.environment(\.defaultMinListRowHeight, 0)
		.scrollContentBackground(.hidden)
		.scrollDismissesKeyboard(.immediately)
		.background { if allowsAll { Backdrop() } }
		.navigationTitle("Sessions")
		.navigationBarTitleDisplayMode(.large)
		.toolbar {
			if !allowsAll { CloseSheetButton() }
			ToolbarItem(placement: .topBarTrailing) {
				Button("New session", systemImage: "plus") { isCreating = true }
			}
		}
		.sessionSearch(text: $search, count: model.library.sessions.count)
		.task(id: model.library.revision(SolveFilter())) { store.refresh(from: model.library) }
		.sessionActions($action)
		.sheet(isPresented: $isCreating) { NewSessionSheet() }
	}

	private var everything: some View {
		Button { onSelect(nil) } label: {
			SessionRow(
				name: "All solves", summary: CountText.solves(model.library.count()), hasLine: !isCurrent(sessions.first)
			)
		}
		.buttonStyle(SessionRowStyle())
	}

	private var store: SessionOverviewStore { model.sessionOverviews }

	private var sessions: [Session] {
		search.isEmpty
			? model.library.sessions
			: model.library.sessions.filter { $0.displayName.localizedStandardContains(search) }
	}

	private func isCurrent(_ session: Session?) -> Bool {
		session != nil && session?.id == model.library.currentSession?.id
	}

	private func row(_ session: Session, before next: Session?) -> some View {
		let overview = store.overviews?[session.id]
		let isCurrent = isCurrent(session)
		return Button { onSelect(session) } label: {
			SessionRow(
				name: session.displayName, summary: store.overviews == nil ? " " : model.summary(of: overview),
				figure: overview?.figure, isCurrent: isCurrent,
				hasLine: next != nil && !isCurrent && !self.isCurrent(next), showsMenu: true
			)
		}
		.buttonStyle(SessionRowStyle())
		.overlay(alignment: .trailing) {
			Menu { SessionMenu(session: session, action: $action, dismiss: dismiss) } label: {
				IconButtonLabel(systemImage: "ellipsis")
			}
			.buttonStyle(PressFadeStyle())
			.padding(.trailing, Spacing.l)
			.accessibilityLabel("Options for \(session.displayName)")
		}
		.swipeActions(edge: .leading) {
			if !isCurrent {
				Button("Use") { use(session) }.tint(Color(white: 0.2))
			}
		}
		.swipeActions(edge: .trailing, allowsFullSwipe: false) {
			Button("Delete", systemImage: "trash") { action = .delete(session) }.tint(Palette.danger)
			Button("Rename", systemImage: "pencil") { action = .rename(session) }.tint(Color(white: 0.2))
		}
		.deleteDisabled(true)
	}

	private func use(_ session: Session) {
		Haptics.shared.succeed()
		withAnimation(Motion.snappy) { model.library.switchSession(to: session.id) }
	}

	private func move(_ source: IndexSet, to destination: Int) {
		guard search.isEmpty else { return }
		var ids = model.library.sessions.map(\.id)
		ids.move(fromOffsets: source, toOffset: destination)
		model.library.reorderSessions(ids)
	}
}
