import CubeDeskCore
import SwiftUI

struct SelectionBar: View {
	let list: SolveListModel
	@Environment(AppModel.self) private var model

	var body: some View {
		HStack(spacing: 0) {
			Menu {
				Button("OK") { setPenalty(.none) }
				Button("+2") { setPenalty(.plusTwo) }
				Button("DNF") { setPenalty(.dnf) }
			} label: {
				label("Penalty", "flag")
			}
			Button { list.sheet = .event(.selection) } label: { label("Event", "cube") }
			Button { list.sheet = .session(.selection) } label: { label("Move", "tray.and.arrow.down") }
			Button { list.confirmsBulkDelete = true } label: { label("Delete", "trash", Palette.danger) }
		}
		.buttonStyle(PressFadeStyle())
		.disabled(isDisabled)
		.padding(Spacing.xs)
		.glass()
		.frame(maxWidth: 420)
		.padding(.horizontal, Spacing.margin)
		.padding(.bottom, Spacing.xs)
		.dynamicTypeSize(...DynamicTypeSize.xLarge)
	}

	private var isDisabled: Bool { list.selectedCount == 0 || list.isWorking }

	private func label(_ title: String, _ symbol: String, _ color: Color = Palette.text) -> some View {
		VStack(spacing: 3) {
			Image(systemName: symbol)
				.font(.system(size: 19, weight: .medium))
				.frame(height: 24)
			Text(title).font(.system(.caption2, weight: .semibold))
		}
		.foregroundStyle(isDisabled ? Palette.tertiaryText : color)
		.animation(Motion.fade, value: isDisabled)
		.frame(maxWidth: .infinity, minHeight: 54)
		.contentShape(.rect)
	}

	private func setPenalty(_ penalty: Solve.Penalty) {
		list.setPenalty(penalty, for: .selection, in: model.library)
	}
}
