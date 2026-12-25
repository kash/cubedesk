import CubeDeskCore
import SwiftUI

struct UndoBar: View {
	let count: Int
	var isCompact = false
	let undo: () -> Void

	var body: some View {
		HStack(spacing: Spacing.s) {
			Text(count == 1 ? "Solve deleted" : "\(CountText.solves(count)) deleted")
				.foregroundStyle(Palette.text)
			Spacer(minLength: Spacing.s)
			Button("Undo", action: undo).buttonStyle(.outline)
		}
		.font(.system(.subheadline))
		.lineLimit(1)
		.padding(.leading, Spacing.l)
		.padding(.trailing, 7)
		.padding(.vertical, 7)
		.background(Palette.sheet, in: .rect(cornerRadius: Radius.card, style: .continuous))
		.outlined(radius: Radius.card)
		.frame(maxWidth: isCompact ? 250 : 420)
		.padding(.horizontal, Spacing.margin)
		.padding(.vertical, isCompact ? Spacing.xs : Spacing.m)
		.transition(.opacity)
		.accessibilityElement(children: .contain)
	}
}
