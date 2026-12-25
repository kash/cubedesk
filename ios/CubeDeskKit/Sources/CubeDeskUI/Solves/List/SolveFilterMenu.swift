import SwiftUI

struct SolveFilterMenu: View {
	@Bindable var list: SolveListModel
	@Environment(AppModel.self) private var model

	var body: some View {
		Menu {
			if list.query.isFiltering {
				Button("Clear filters", systemImage: "xmark") { change { $0.clearFilters() } }
			}
			Picker("Sort", selection: $list.query.order) {
				ForEach(SolveQuery.Order.allCases, id: \.self) { Text($0.rawValue) }
			}
			.pickerStyle(.inline)
			Section("Show only") {
				if events.count > 1 || list.query.eventType != nil {
					Picker("Event", selection: event) {
						Text("All events").tag(String?.none)
						ForEach(events, id: \.self) { id in
							Text(model.settings.event(id: id)?.name ?? "Deleted event").tag(Optional(id))
						}
					}
					.pickerStyle(.menu)
				}
				ForEach(SolveQuery.Condition.all) { condition in
					Picker(condition.id, selection: rule(for: condition)) {
						Text("Any").tag(SolveQuery.Rule.any)
						Text(condition.only).tag(SolveQuery.Rule.only)
						Text(condition.none).tag(SolveQuery.Rule.none)
					}
					.pickerStyle(.menu)
				}
			}
		} label: {
			IconButtonLabel(systemImage: "line.3.horizontal.decrease", isOn: isActive)
		}
		.buttonStyle(.plain)
		.accessibilityLabel("Sort and filter")
		.accessibilityValue(isActive ? "On" : "")
	}

	private var isActive: Bool {
		list.query.order != .newest || list.query.isFiltering
	}

	private var events: [String] { list.contents?.events ?? [] }

	private var event: Binding<String?> {
		Binding { list.query.eventType } set: { event in change { $0.eventType = event } }
	}

	private func rule(for condition: SolveQuery.Condition) -> Binding<SolveQuery.Rule> {
		Binding { condition.rule(list.query) } set: { rule in change { condition.change(&$0, rule) } }
	}

	private func change(_ change: (inout SolveQuery) -> Void) {
		withAnimation(Motion.snappy) { change(&list.query) }
	}
}
