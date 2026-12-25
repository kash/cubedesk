import CubeDeskCore
import CubeDeskData
import SwiftUI

struct SessionPage: View {
	let sessionID: String
	@Environment(AppModel.self) private var model
	@Environment(\.dismiss) private var dismiss
	@State private var list: SolveListModel
	@State private var action: SessionAction?

	init(sessionID: String) {
		self.sessionID = sessionID
		_list = State(initialValue: SolveListModel(query: SolveQuery(sessionID: sessionID)))
	}

	var body: some View {
		let session = model.library.session(id: sessionID)
		SolveListView(list: list, title: session?.name ?? "", textTitle: textTitle(session)) {
			header(session)
		} menuItems: {
			if let session { Section { SessionMenu(session: session, action: $action) } }
		}
		.background(Palette.canvas)
		.navigationBarTitleDisplayMode(.inline)
		.sessionActions($action)
		.onChange(of: session == nil) { if session == nil { dismiss() } }
		.onChange(of: eventTypes, initial: true) { _, events in
			if let current = list.query.eventType, events.contains(current) { return }
			show(events.first)
		}
	}

	private var eventTypes: [String] {
		model.library.eventTypes(inSession: sessionID)
	}

	private func header(_ session: Session?) -> some View {
		VStack(alignment: .leading, spacing: Spacing.xl) {
			if let session { currentState(session) }
			if eventTypes.count > 1 { events }
			if let eventType = list.query.eventType {
				SessionAnalytics(filter: SolveFilter(eventType: eventType, sessionID: sessionID))
					.padding(.horizontal, Spacing.l)
				HStack(spacing: Spacing.s) {
					Text("Solves")
						.font(.headline)
						.accessibilityAddTraits(.isHeader)
					ScrollView(.horizontal, showsIndicators: false) {
						HStack(spacing: Spacing.s) { ActiveFilterChips(list: list) }
					}
				}
				.frame(minHeight: ControlHeight.compact)
				.padding(.horizontal, Spacing.l)
			}
		}
		.frame(maxWidth: .infinity, alignment: .leading)
		.padding(.top, Spacing.m)
	}

	@ViewBuilder private func currentState(_ session: Session) -> some View {
		if model.library.currentSession?.id == session.id {
			Label("New solves go to this session", systemImage: "checkmark.circle.fill")
				.font(.subheadline)
				.foregroundStyle(Palette.secondaryText)
				.padding(.horizontal, Spacing.l)
		} else {
			Button("Make current") {
				withAnimation(Motion.snappy) { model.library.switchSession(to: session.id) }
			}
			.buttonStyle(.secondary)
			.frame(maxWidth: 400)
			.padding(.horizontal, Spacing.l)
		}
	}

	private var events: some View {
		ScrollView(.horizontal, showsIndicators: false) {
			HStack(spacing: Spacing.s) {
				ForEach(eventTypes, id: \.self) { id in
					let isSelected = list.query.eventType == id
					Button {
						withAnimation(Motion.snappy) { show(id) }
					} label: {
						Pill(model.settings.event(id: id)?.name ?? "Deleted event", isSelected: isSelected)
							.frame(minHeight: ControlHeight.compact)
					}
					.buttonStyle(.plain)
					.accessibilityAddTraits(isSelected ? .isSelected : [])
				}
			}
			.padding(.horizontal, Spacing.l)
		}
	}

	private func show(_ eventType: String?) {
		var query = SolveQuery(eventType: eventType, sessionID: sessionID)
		query.order = list.query.order
		list.start(with: query)
	}

	private func textTitle(_ session: Session?) -> String {
		"\(session?.name ?? "Session"), \(CountText.solves(list.contents?.solves.count ?? 0))"
	}
}
