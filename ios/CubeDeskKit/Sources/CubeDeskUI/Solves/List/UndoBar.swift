import CubeDeskCore
import SwiftUI

struct UndoBar: View {
	let count: Int
	let undo: () -> Void

	var body: some View {
		HStack(spacing: Spacing.s) {
			Text(count == 1 ? "Solve deleted" : "\(CountText.solves(count)) deleted")
				.font(.system(.subheadline, weight: .medium))
				.foregroundStyle(Palette.text)
			Spacer(minLength: Spacing.s)
			Button("Undo", action: undo)
				.font(.system(.subheadline, weight: .semibold))
				.foregroundStyle(Palette.text)
				.buttonStyle(PressFadeStyle())
				.frame(minWidth: 72, minHeight: ControlHeight.compact)
				.background(Palette.raised, in: .capsule)
				.contentShape(.capsule)
		}
		.lineLimit(1)
		.padding(.leading, Spacing.xl)
		.padding(.trailing, 5)
		.padding(.vertical, 5)
		.glass()
		.frame(maxWidth: 420)
		.padding(.horizontal, Spacing.margin)
		.padding(.bottom, Spacing.s)
		.transition(.move(edge: .bottom).combined(with: .opacity))
		.accessibilityElement(children: .contain)
	}
}
