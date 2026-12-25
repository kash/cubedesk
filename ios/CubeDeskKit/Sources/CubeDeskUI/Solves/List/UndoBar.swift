import CubeDeskCore
import SwiftUI

struct UndoBar: View {
	let count: Int
	let undo: () -> Void

	var body: some View {
		HStack(spacing: Spacing.s) {
			Text(count == 1 ? "Solve deleted" : "\(CountText.solves(count)) deleted")
				.font(.subheadline)
				.foregroundStyle(Palette.text)
			Button("Undo", action: undo)
				.font(.subheadline.weight(.semibold))
				.buttonStyle(.plain)
				.padding(.horizontal, Spacing.m)
				.frame(minHeight: ControlHeight.compact)
				.contentShape(.rect)
		}
		.padding(.leading, Spacing.xl)
		.padding(.trailing, Spacing.s)
		.glass(isInteractive: true)
		.padding(.bottom, Spacing.m)
		.transition(.move(edge: .bottom).combined(with: .opacity))
		.accessibilityElement(children: .contain)
	}
}
