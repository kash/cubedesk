import CubeDeskCore
import SwiftUI

struct SessionPickerSheet: View {
	private static let searchThreshold = 8

	let selection: String?
	var makesNewCurrent = true
	var title = "Sessions"
	var excludedID: String?
	var canCreate = true
	let onSelect: (Session) -> Void
	@Environment(AppModel.self) private var model
	@Environment(\.dismiss) private var dismiss
	@State private var search = ""
	@State private var isNaming = false
	@State private var name = ""
	@FocusState private var isNameFocused: Bool

	var body: some View {
		NavigationStack {
			Group {
				if model.library.sessions.count > Self.searchThreshold {
					list.searchable(text: $search, prompt: "Search sessions")
				} else {
					list
				}
			}
			.navigationTitle(title)
			.navigationBarTitleDisplayMode(.inline)
			.toolbar {
				ToolbarItem(placement: .cancellationAction) {
					Button("Close", systemImage: "xmark") { dismiss() }
				}
			}
		}
		.presentationDetents([.medium, .large])
		.presentationDragIndicator(.visible)
	}

	private var list: some View {
		ScrollViewReader { proxy in
			List {
				if canCreate, search.isEmpty { newSession }
				ForEach(sessions) { session in
					Button {
						onSelect(session)
						dismiss()
					} label: {
						row(session)
					}
				}
			}
			.listStyle(.plain)
			.scrollContentBackground(.hidden)
			.overlay {
				if sessions.isEmpty, !search.isEmpty { ContentUnavailableView.search(text: search) }
			}
			.onAppear { if let selectedID { proxy.scrollTo(selectedID, anchor: .center) } }
		}
	}

	private var sessions: [Session] {
		model.library.sessions.filter { session in
			session.id != excludedID && (search.isEmpty || session.name.localizedStandardContains(search))
		}
	}

	private var selectedID: String? {
		selection.flatMap { model.library.session(id: $0)?.id }
	}

	private func row(_ session: Session) -> some View {
		HStack {
			Text(session.name.isEmpty ? "Untitled session" : session.name)
				.foregroundStyle(Palette.text)
			Spacer()
			if session.id == selectedID {
				Image(systemName: "checkmark")
					.font(.body.weight(.semibold))
					.foregroundStyle(Palette.white)
			}
		}
		.frame(minHeight: 32)
		.contentShape(.rect)
		.accessibilityElement(children: .combine)
		.accessibilityAddTraits(session.id == selectedID ? .isSelected : [])
		.listRowBackground(Color.clear)
	}

	@ViewBuilder private var newSession: some View {
		Group {
			if isNaming {
				HStack {
					TextField("Session name", text: $name)
						.focused($isNameFocused)
						.submitLabel(.done)
						.onSubmit(create)
						.onAppear { isNameFocused = true }
					Button("Create", action: create)
						.fontWeight(.semibold)
						.disabled(trimmedName.isEmpty)
				}
				.buttonStyle(.borderless)
			} else {
				Button {
					withAnimation(Motion.snappy) { isNaming = true }
				} label: {
					Label("New session", systemImage: "plus")
						.foregroundStyle(Palette.text)
						.frame(maxWidth: .infinity, alignment: .leading)
						.contentShape(.rect)
				}
			}
		}
		.frame(minHeight: 32)
		.listRowBackground(Color.clear)
	}

	private var trimmedName: String {
		name.trimmingCharacters(in: .whitespacesAndNewlines)
	}

	private func create() {
		if trimmedName.isEmpty { return }
		let settings = model.settings
		let previousID = settings.sessionID
		let eventType = settings.eventType
		let session = model.library.createSession(name: trimmedName, eventType: eventType)
		onSelect(session)
		settings.update {
			$0.eventType = eventType
			if !makesNewCurrent { $0.sessionID = previousID }
		}
		dismiss()
	}
}
