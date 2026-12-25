import CubeDeskCore
import SwiftUI

struct UndoBar: View {
	let count: Int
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
		.frame(maxWidth: 420)
		.padding(.horizontal, Spacing.margin)
		.padding(.bottom, Spacing.m)
		.transition(.move(edge: .bottom).combined(with: .opacity))
		.accessibilityElement(children: .contain)
	}
}
