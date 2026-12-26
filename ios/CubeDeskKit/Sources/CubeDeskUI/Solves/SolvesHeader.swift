import CubeDeskCore
import SwiftUI

struct SolvesHeader: View {
	@Bindable var list: SolveListModel
	let session: Session?
	let openSessions: () -> Void
	@State private var picksEvent = false
	@State private var isCreating = false
	@Environment(AppModel.self) private var model

	var body: some View {
		HStack(spacing: Spacing.s) {
			if list.isSelecting { selection } else { controls }
		}
		.buttonStyle(.outline)
		.frame(height: ControlHeight.compact)
		.padding(.top, Spacing.xs)
		.dynamicTypeSize(...DynamicTypeSize.accessibility1)
	}

	@ViewBuilder private var controls: some View {
		HStack(spacing: 0) {
			EventButton(event: selectedEvent) { picksEvent = true }
				.sheet(isPresented: $picksEvent) {
					EventPickerSheet(selection: list.query.eventType, filterEvents: events, selectAll: {
						list.query.eventType = nil
					}) { list.query.eventType = $0.id }
				}
			SessionDropdown(session: session, manage: openSessions, create: { isCreating = true }) { session in
				list.scope = session.map { .session($0.id) } ?? .everything
			}
			.sheet(isPresented: $isCreating) {
				NewSessionSheet { list.scope = .current }
			}
		}
		Spacer(minLength: 0)
		SolveFilterMenu(list: list)
		moreMenu
	}

	@ViewBuilder private var selection: some View {
		Text(list.selectedCount == 0 ? "Select solves" : "\(CountText.number(list.selectedCount)) selected")
			.font(.system(.body, weight: .semibold))
			.monospacedDigit()
			.foregroundStyle(Palette.text)
			.lineLimit(1)
			.minimumScaleFactor(0.6)
			.accessibilityAddTraits(.isHeader)
		Spacer(minLength: 0)
		Button(isEverythingSelected ? "Select none" : "Select all") {
			Haptics.shared.select()
			if isEverythingSelected { list.selection.clear() } else { list.selection.selectEverything() }
		}
		.fixedSize()
		Button("Done") { withAnimation(Motion.snappy) { list.isSelecting = false } }
			.fixedSize()
	}

	private var moreMenu: some View {
		Menu {
			Group {
				Button("Select", systemImage: "checkmark.circle") {
					withAnimation(Motion.snappy) { list.isSelecting = true }
				}
				Button("View as text", systemImage: "text.alignleft") {
					list.sheet = .text(title: textTitle, solves: list.contents?.solves ?? [])
				}
			}
			.disabled(count == 0)
		} label: {
			IconButtonLabel(systemImage: "ellipsis")
		}
		.buttonStyle(PressFadeStyle())
		.accessibilityLabel("More")
	}

	private var count: Int { list.contents?.solves.count ?? 0 }

	private var isEverythingSelected: Bool { count > 0 && list.selectedCount == count }

	private var events: [EventType] {
		(list.contents?.events ?? []).map(event)
	}

	private var selectedEvent: EventType? { list.query.eventType.map(event) }

	private func event(_ id: String) -> EventType {
		model.settings.event(id: id) ?? EventType(id: id, name: "Deleted event", scramble: "none")
	}

	private var textTitle: String {
		let count = CountText.solves(count)
		if let session { return "\(session.displayName), \(count)" }
		guard let username = model.account.account?.username, !username.isEmpty else { return count }
		return "\(count) by \(username)"
	}
}
