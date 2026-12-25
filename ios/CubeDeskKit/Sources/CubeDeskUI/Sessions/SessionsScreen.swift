import CubeDeskCore
import SwiftUI

struct SessionsScreen: View {
	@Environment(AppModel.self) private var model
	@State private var store = SessionOverviewStore()
	@State private var action: SessionAction?
	@State private var isCreating = false
	@State private var editMode = EditMode.inactive
	@State private var path: [String] = []

	var body: some View {
		NavigationStack(path: $path) {
			List {
				ForEach(model.library.sessions) { session in
					NavigationLink(value: session.id) { row(session) }
						.listRowBackground(Color.clear)
						.listRowSeparatorTint(Palette.line)
						.contextMenu { SessionMenu(session: session, action: $action) }
						.swipeActions(edge: .leading) {
							if model.library.currentSession?.id != session.id {
								Button("Make current") { model.library.switchSession(to: session.id) }
									.tint(Palette.pressed)
							}
						}
						.swipeActions(edge: .trailing, allowsFullSwipe: false) {
							Button("Delete", systemImage: "trash") { action = .delete(session) }
								.tint(Palette.danger)
							Button("Rename", systemImage: "pencil") { action = .rename(session) }
								.tint(Palette.pressed)
						}
						.deleteDisabled(true)
				}
				.onMove(perform: move)
			}
			.listStyle(.plain)
			.scrollContentBackground(.hidden)
			.background(Palette.canvas)
			.environment(\.editMode, $editMode)
			.navigationTitle("Sessions")
			.navigationDestination(for: String.self) { SessionPage(sessionID: $0) }
			.toolbar { toolbar }
		}
		.sensoryFeedback(.success, trigger: model.library.currentSession?.id)
		.task(id: model.library.revision(SolveFilter())) { await store.refresh(from: model.library) }
		.sessionActions($action)
		.sheet(isPresented: $isCreating) { NewSessionSheet() }
	}

	@ToolbarContentBuilder private var toolbar: some ToolbarContent {
		if editMode.isEditing {
			ToolbarItem(placement: .confirmationAction) {
				Button("Done") { withAnimation { editMode = .inactive } }
			}
		} else {
			if model.library.sessions.count > 1 {
				ToolbarItem(placement: .topBarLeading) {
					Button("Reorder", systemImage: "arrow.up.arrow.down") {
						withAnimation { editMode = .active }
					}
				}
			}
			ToolbarItem(placement: .primaryAction) {
				Button("New session", systemImage: "plus") { isCreating = true }
			}
		}
	}

	private func row(_ session: Session) -> some View {
		let overview = store.overviews?[session.id]
		return SessionRow(
			session: session, overview: overview, isCurrent: session.id == model.library.currentSession?.id,
			eventNames: (overview?.eventTypes ?? []).compactMap { model.settings.event(id: $0)?.name }
				.joined(separator: ", ")
		)
		.opacity(store.overviews == nil ? 0.6 : 1)
	}

	private func move(_ source: IndexSet, to destination: Int) {
		var ids = model.library.sessions.map(\.id)
		ids.move(fromOffsets: source, toOffset: destination)
		model.library.reorderSessions(ids)
	}
}
