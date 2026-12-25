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
	@State private var store = SessionOverviewStore()
	@State private var search = ""
	@State private var isNaming = false
	@State private var name = ""
	@FocusState private var isNameFocused: Bool

	var body: some View {
		VStack(spacing: 0) {
			header
			if isNaming { nameField }
			if showsSearch {
				SearchField(prompt: "Search sessions", text: $search)
					.padding(.horizontal, Spacing.margin)
					.padding(.bottom, Spacing.s)
			}
			list
		}
		.presentationDetents([.medium, .large])
		.presentationBackground(Palette.sheet)
		.task(id: model.library.revision(SolveFilter())) { await store.refresh(from: model.library) }
	}

	private var header: some View {
		ScreenHeader(title, trailing: {
			HStack(spacing: Spacing.s) {
				if canCreate {
					Button { toggleNaming() } label: {
						IconButtonLabel(systemImage: "plus", isOn: isNaming)
					}
					.buttonStyle(PressFadeStyle())
					.accessibilityLabel("New session")
				}
				IconButton("Close", systemImage: "xmark") { dismiss() }
			}
		})
		.padding(.horizontal, Spacing.margin)
		.padding(.top, Spacing.xl)
	}

	private var nameField: some View {
		HStack(spacing: Spacing.s) {
			FormField("Session name", text: $name)
				.focused($isNameFocused)
				.submitLabel(.done)
				.onSubmit(create)
				.onAppear { isNameFocused = true }
			Button("Create", action: create)
				.font(.system(.subheadline, weight: .semibold))
				.foregroundStyle(Palette.onAccent)
				.padding(.horizontal, Spacing.l)
				.frame(minHeight: ControlHeight.regular)
				.background(Palette.white, in: .rect(cornerRadius: Radius.field, style: .continuous))
				.buttonStyle(PressFadeStyle())
				.opacity(trimmedName.isEmpty ? 0.3 : 1)
				.disabled(trimmedName.isEmpty)
		}
		.padding(.horizontal, Spacing.margin)
		.padding(.bottom, Spacing.m)
		.transition(.opacity)
	}

	private var list: some View {
		ScrollViewReader { proxy in
			ScrollView {
				LazyVStack(spacing: 0) {
					let sessions = sessions
					ForEach(Array(sessions.enumerated()), id: \.element.id) { index, session in
						Button { choose(session) } label: {
							let overview = store.overviews?[session.id]
							SessionRow(
								name: session.displayName,
								summary: store.overviews == nil ? " " : model.summary(of: overview),
								figure: overview?.figure, isCurrent: session.id == selectedID,
								hasLine: hasLine(below: index, in: sessions)
							)
						}
						.buttonStyle(SessionRowStyle())
					}
					if sessions.isEmpty {
						Text("No sessions match")
							.font(.system(.body))
							.foregroundStyle(Palette.secondaryText)
							.frame(maxWidth: .infinity, alignment: .leading)
							.padding(Spacing.margin)
					}
				}
				.padding(.bottom, Spacing.l)
			}
			.scrollDismissesKeyboard(.immediately)
			.onAppear { if let selectedID { proxy.scrollTo(selectedID, anchor: .center) } }
		}
	}

	private func hasLine(below index: Int, in sessions: [Session]) -> Bool {
		index + 1 < sessions.count && ![sessions[index].id, sessions[index + 1].id].contains(selectedID)
	}

	private var showsSearch: Bool { model.library.sessions.count > Self.searchThreshold }

	private var sessions: [Session] {
		model.library.sessions.filter { session in
			session.id != excludedID && (search.isEmpty || session.displayName.localizedStandardContains(search))
		}
	}

	private var selectedID: String? {
		selection.flatMap { model.library.session(id: $0)?.id }
	}

	private var trimmedName: String {
		String(name.trimmingCharacters(in: .whitespacesAndNewlines).prefix(200))
	}

	private func choose(_ session: Session) {
		Haptics.shared.select()
		onSelect(session)
		dismiss()
	}

	private func toggleNaming() {
		withAnimation(Motion.snappy) {
			isNaming.toggle()
			name = ""
		}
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
