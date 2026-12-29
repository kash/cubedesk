import CubeDeskCore
import SwiftUI

struct SelectionBar: View {
	static let height: CGFloat = 60

	let list: SolveListModel
	@Environment(AppModel.self) private var model

	var body: some View {
		VStack(spacing: 0) {
			Hairline()
			HStack(spacing: 0) {
				Menu {
					Button("OK") { setPenalty(.none) }
					Button("+2") { setPenalty(.plusTwo) }
					Button("DNF") { setPenalty(.dnf) }
				} label: {
					label("Penalty", "flag")
				}
				Button { list.sheet = .event(.selection) } label: { label("Event", "cube") }
				Button { list.sheet = .session(.selection) } label: { label("Session", "tray") }
				Button { list.confirmsBulkDelete = true } label: { label("Delete", "trash", Palette.danger) }
			}
			.buttonStyle(PressFadeStyle())
			.disabled(isDisabled)
			.padding(.horizontal, Spacing.s)
		}
		.dynamicTypeSize(...DynamicTypeSize.accessibility1)
	}

	private var isDisabled: Bool { list.selectedCount == 0 || list.isWorking }

	private func label(_ title: String, _ symbol: String, _ color: Color = Palette.text) -> some View {
		VStack(spacing: 5) {
			Image(systemName: symbol)
				.font(.system(size: 17, weight: .medium))
				.frame(height: 22)
			Text(title).font(.system(.caption, weight: .medium))
		}
		.foregroundStyle(isDisabled ? Palette.tertiaryText : color)
		.animation(Motion.fade, value: isDisabled)
		.frame(maxWidth: .infinity, minHeight: Self.height)
		.contentShape(.rect)
	}

	private func setPenalty(_ penalty: Solve.Penalty) {
		list.setPenalty(penalty, for: .selection, in: model.library)
	}
}
