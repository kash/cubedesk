import SwiftUI

struct SolveFilterMenu: View {
	@Bindable var list: SolveListModel

	var body: some View {
		Menu {
			if !list.query.activeConditions.isEmpty {
				Button("Clear filters", systemImage: "xmark") { change { $0.clearConditions() } }
			}
			Picker("Sort", selection: $list.query.order) {
				ForEach(SolveQuery.Order.allCases, id: \.self) { Text($0.rawValue) }
			}
			.pickerStyle(.inline)
			Section("Filter") {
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
			Label("Sort and filter", systemImage: isActive ? "line.3.horizontal.decrease.circle.fill" : "line.3.horizontal.decrease")
		}
		.accessibilityValue(isActive ? "On" : "")
	}

	private var isActive: Bool {
		list.query.order != .newest || !list.query.activeConditions.isEmpty
	}

	private func rule(for condition: SolveQuery.Condition) -> Binding<SolveQuery.Rule> {
		Binding { condition.rule(list.query) } set: { rule in change { condition.change(&$0, rule) } }
	}

	private func change(_ change: (inout SolveQuery) -> Void) {
		withAnimation(Motion.snappy) { change(&list.query) }
	}
}
