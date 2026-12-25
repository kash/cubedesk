import CubeDeskCore
import SwiftUI

struct SolveBulkActions: ToolbarContent {
	let list: SolveListModel
	let model: AppModel

	var body: some ToolbarContent {
		ToolbarItemGroup(placement: .bottomBar) {
			Group {
				Menu("Penalty") {
					Button("OK") { setPenalty(.none) }
					Button("+2") { setPenalty(.plusTwo) }
					Button("DNF") { setPenalty(.dnf) }
				}
				Spacer()
				Button("Event") { list.sheet = .event(.selection) }
				Spacer()
				Button("Session") { list.sheet = .session(.selection) }
				Spacer()
				Button("Delete", systemImage: "trash", role: .destructive) { list.confirmsBulkDelete = true }
					.tint(Palette.danger)
			}
			.disabled(list.selectedCount == 0 || list.isWorking)
		}
	}

	private func setPenalty(_ penalty: Solve.Penalty) {
		list.setPenalty(penalty, for: .selection, in: model.library)
	}
}
