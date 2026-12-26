import CubeDeskCore
import SwiftUI

struct SessionsScreen: View {
	private static let searchThreshold = 8

	var allowsAll = true
	let onSelect: (Session?) -> Void
	@Environment(AppModel.self) private var model
	@Environment(\.dismiss) private var dismiss
	@State private var action: SessionAction?
	@State private var isCreating = false
	@State private var editMode = EditMode.inactive
	@State private var search = ""
	@State private var isTitleVisible = true
	@ScaledMetric(relativeTo: .title) private var titleSize: CGFloat = 28

	var body: some View {
		List {
			Group {
				title
				if model.library.sessions.count > Self.searchThreshold, !editMode.isEditing {
					SearchField(prompt: "Search sessions", text: $search)
						.padding(.horizontal, Spacing.margin)
						.padding(.bottom, Spacing.m)
				}
				if allowsAll, search.isEmpty, !editMode.isEditing { everything }
				let sessions = sessions
				ForEach(Array(sessions.enumerated()), id: \.element.id) { index, session in
					row(session, before: index + 1 < sessions.count ? sessions[index + 1] : nil)
				}
					.onMove(perform: move)
					.moveDisabled(!editMode.isEditing)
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
		.environment(\.editMode, $editMode)
		.onScrollGeometryChange(for: Bool.self) { $0.contentOffset.y + $0.contentInsets.top < 40 } action: { _, isVisible in
			withAnimation(Motion.fade) { isTitleVisible = isVisible }
		}
		.screenHeader { header }
		.task(id: model.library.revision(SolveFilter())) { store.refresh(from: model.library) }
		.sessionActions($action)
		.sheet(isPresented: $isCreating) { NewSessionSheet() }
	}

	private var header: some View {
		HStack(spacing: Spacing.s) {
			IconButton("Back", systemImage: "chevron.left") { dismiss() }
			Spacer()
			if editMode.isEditing {
				IconButton("Done", systemImage: "checkmark") { withAnimation(Motion.snappy) { editMode = .inactive } }
			} else {
				if model.library.sessions.count > 1, search.isEmpty {
					IconButton("Reorder", systemImage: "arrow.up.arrow.down") {
						withAnimation(Motion.snappy) { editMode = .active }
					}
				}
				IconButton("New session", systemImage: "plus") { isCreating = true }
			}
		}
		.frame(height: ControlHeight.compact)
		.overlay {
			Text("Sessions")
				.font(.system(size: 17, weight: .semibold))
				.foregroundStyle(Palette.text)
				.opacity(isTitleVisible ? 0 : 1)
				.accessibilityHidden(true)
		}
		.padding(.top, Spacing.xs)
	}

	private var title: some View {
		Text("Sessions")
			.font(.system(size: titleSize, weight: .semibold))
			.tracking(-0.5)
			.foregroundStyle(Palette.text)
			.padding(.horizontal, Spacing.margin)
			.padding(.top, Spacing.m)
			.padding(.bottom, Spacing.m)
			.accessibilityAddTraits(.isHeader)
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
				figure: editMode.isEditing ? nil : overview?.figure, isCurrent: isCurrent,
				hasLine: next != nil && !isCurrent && !self.isCurrent(next), showsMenu: !editMode.isEditing
			)
		}
		.buttonStyle(SessionRowStyle())
		.disabled(editMode.isEditing)
		.overlay(alignment: .trailing) {
			if !editMode.isEditing {
				Menu { SessionMenu(session: session, action: $action, dismiss: dismiss) } label: {
					IconButtonLabel(systemImage: "ellipsis")
				}
				.buttonStyle(PressFadeStyle())
				.padding(.trailing, Spacing.l)
				.accessibilityLabel("Options for \(session.displayName)")
			}
		}
		.contentShape(.contextMenuPreview, .rect(cornerRadius: Radius.card, style: .continuous))
		.contextMenu { SessionMenu(session: session, action: $action, dismiss: dismiss) }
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
		var ids = model.library.sessions.map(\.id)
		ids.move(fromOffsets: source, toOffset: destination)
		model.library.reorderSessions(ids)
	}
}
