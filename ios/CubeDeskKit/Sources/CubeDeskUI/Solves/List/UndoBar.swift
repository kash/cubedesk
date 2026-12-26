import CubeDeskCore
import SwiftUI

struct UndoBar: View {
	let count: Int
	var isCompact = false
	let undo: () -> Void

	var body: some View {
		HStack(spacing: Spacing.m) {
			Text(count == 1 ? "Solve deleted" : "\(CountText.solves(count)) deleted")
				.foregroundStyle(Palette.text)
			Rectangle().fill(Palette.border).frame(width: 1, height: 16)
			Button(action: undo) {
				Label("Undo", systemImage: "arrow.uturn.backward")
					.labelStyle(.titleAndIcon)
					.foregroundStyle(Palette.chart)
					.frame(minHeight: ControlHeight.compact)
					.contentShape(.rect.inset(by: -6))
			}
			.buttonStyle(PressFadeStyle())
		}
		.font(.system(.footnote, weight: .medium))
		.lineLimit(1)
		.padding(.horizontal, Spacing.l)
		.background(Palette.sheet, in: .capsule)
		.overlay { Capsule().strokeBorder(Palette.border, lineWidth: 1).allowsHitTesting(false) }
		.shadow(color: .black.opacity(0.35), radius: 10, y: 4)
		.padding(.horizontal, Spacing.margin)
		.padding(.vertical, isCompact ? Spacing.xs : Spacing.margin)
		.transition(.drift(y: isCompact ? -8 : 8))
		.accessibilityElement(children: .contain)
	}
}
