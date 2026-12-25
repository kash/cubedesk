import SwiftUI

struct SolveFilterMenu: View {
	@Binding var query: SolveQuery

	var body: some View {
		Menu {
			Picker("Sort", selection: $query.order) {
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
			Label(
				"Sort and filter",
				systemImage: isActive ? "line.3.horizontal.decrease.circle.fill" : "line.3.horizontal.decrease"
			)
		}
	}

	private var isActive: Bool {
		query.order != .newest || !query.activeConditions.isEmpty
	}

	private func rule(for condition: SolveQuery.Condition) -> Binding<SolveQuery.Rule> {
		Binding {
			condition.rule(query)
		} set: { rule in
			withAnimation(Motion.snappy) { condition.change(&query, rule) }
		}
	}
}
