import CubeDeskCore
import SwiftUI

struct UndoBar: View {
	let count: Int
	var isCompact = false
	let undo: () -> Void
	let dismiss: () -> Void
	@Environment(\.accessibilityReduceMotion) private var reduceMotion
	@GestureState(resetTransaction: Transaction(animation: Motion.snappy)) private var drag: CGFloat = 0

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
		.contentShape(.capsule)
		.highPriorityGesture(swipeDown)
		.offset(y: reduceMotion ? 0 : drag)
		.opacity(1 - min(drag / 100, 0.8))
		.padding(.horizontal, Spacing.margin)
		.padding(.vertical, isCompact ? Spacing.xs : Spacing.margin)
		.transition(.drift(y: drag > 0 ? ControlHeight.compact : (isCompact ? -8 : 8)))
		.accessibilityElement(children: .contain)
		.accessibilityAction(named: "Dismiss", dismiss)
	}

	private var swipeDown: some Gesture {
		DragGesture(coordinateSpace: .global)
			.updating($drag) { value, drag, _ in
				drag = value.translation.height > abs(value.translation.width) ? value.translation.height : 0
			}
			.onEnded { value in
				guard value.translation.height > abs(value.translation.width) else { return }
				if value.translation.height > 28 || value.predictedEndTranslation.height > 56 {
					dismiss()
				}
			}
	}
}
