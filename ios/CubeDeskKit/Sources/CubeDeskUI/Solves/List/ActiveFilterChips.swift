import SwiftUI

struct ActiveFilterChips: View {
	@Bindable var list: SolveListModel

	var body: some View {
		Group {
			if list.query.order != .newest {
				FilterChip(title: list.query.order.rawValue, clear: { change { $0.order = .newest } })
			}
			ForEach(list.query.activeConditions) { condition in
				FilterChip(title: list.query.title(of: condition), clear: { change { $0.clear(condition) } })
			}
		}
		.transition(.scale(scale: 0.8).combined(with: .opacity))
	}

	private func change(_ change: (inout SolveQuery) -> Void) {
		withAnimation(Motion.snappy) { change(&list.query) }
	}
}
