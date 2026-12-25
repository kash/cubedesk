import CubeDeskCore
import SwiftUI

struct SolvesHeader: View {
	@Bindable var list: SolveListModel
	let session: Session?
	let openSessions: () -> Void
	let showStats: () -> Void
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
		Button(action: openSessions) { PickerLabel(name) }
			.accessibilityLabel("Session, \(name)")
			.accessibilityHint("Shows your sessions")
		if events.count > 1 || list.query.eventType != nil {
			Menu {
				Picker("Event", selection: event) {
					Text("All events").tag(String?.none)
					ForEach(events, id: \.self) { id in Text(eventName(id)).tag(Optional(id)) }
				}
			} label: {
				PickerLabel(list.query.eventType.map(eventName) ?? "All events")
			}
			.menuStyle(.button)
			.accessibilityLabel("Event, \(list.query.eventType.map(eventName) ?? "all events")")
			.layoutPriority(1)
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
				Button("Show stats", systemImage: "chart.bar", action: showStats)
			}
			.disabled(count == 0)
		} label: {
			IconButtonLabel(systemImage: "ellipsis")
		}
		.buttonStyle(PressFadeStyle())
		.accessibilityLabel("More")
	}

	private var name: String { session?.displayName ?? "All solves" }

	private var count: Int { list.contents?.solves.count ?? 0 }

	private var isEverythingSelected: Bool { count > 0 && list.selectedCount == count }

	private var events: [String] { list.contents?.events ?? [] }

	private var event: Binding<String?> {
		Binding { list.query.eventType } set: { event in
			withAnimation(Motion.snappy) { list.query.eventType = event }
		}
	}

	private func eventName(_ id: String) -> String {
		model.settings.event(id: id)?.name ?? "Deleted event"
	}

	private var textTitle: String {
		let count = CountText.solves(count)
		if let session { return "\(session.displayName), \(count)" }
		guard let username = model.account.account?.username, !username.isEmpty else { return count }
		return "\(count) by \(username)"
	}
}
