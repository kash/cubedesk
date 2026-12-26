import SwiftUI

struct ScrambleText: View {
	let model: TimerModel
	let largest: CGFloat
	@State private var width: CGFloat = 340

	private var scramble: ScrambleModel { model.scramble }

	var body: some View {
		ZStack {
			if model.input == .smartCube, model.cube.isConnected {
				SmartScramble(model: model, largest: largest)
					.frame(minHeight: largest * 2.9)
			} else if scramble.text.isEmpty {
				Text(scramble.isGenerating ? "Scrambling" : "No scramble")
					.font(.system(.body, weight: .medium))
					.foregroundStyle(Palette.tertiaryText)
					.frame(minHeight: scramble.isGenerating ? largest * 2.9 : nil)
			} else {
				ScrambleLines(tokens: scramble.tokens, typeID: scramble.typeID, font: model.font, largest: largest, width: $width)
					.id(scramble.text)
					.transition(change)
					.accessibilityElement(children: .ignore)
					.accessibilityLabel("Scramble, \(scramble.speech)")
					.accessibilityHint("Copies the scramble")
					.accessibilityAddTraits(.isButton)
					.accessibilityAction { model.perform(.copyScramble) }
					.accessibilityAction(named: "New scramble") { model.perform(.newScramble) }
					.accessibilityIdentifier("scramble")
			}
		}
		.animation(Motion.fade, value: scramble.text)
		.offset(x: model.scrambleSlide * 0.7)
		.opacity(1 - min(abs(model.scrambleSlide) / 240, 0.5))
		.opacity(model.pressedAction == .copyScramble ? 0.6 : 1)
		.overlay(alignment: .top) {
			if model.hasCopiedScramble {
				CopiedLabel()
					.fixedSize()
					.offset(y: -42)
					.transition(.opacity.combined(with: .offset(y: 6)))
			}
		}
		.onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: {
			model.touches.scrambleRegion = $0.insetBy(dx: 0, dy: -Spacing.m)
		}
		.onDisappear { model.touches.scrambleRegion = .zero }
		.onChange(of: model.engine.isActive, initial: true) { scramble.setTimerRunning(model.engine.isActive) }
	}

	private var change: AnyTransition {
		let step = CGFloat(model.scrambleStep)
		if step == 0 { return .opacity }
		return .asymmetric(
			insertion: .offset(x: -step * 44).combined(with: .opacity),
			removal: .offset(x: step * 44).combined(with: .opacity)
		)
	}
}

private struct CopiedLabel: View {
	var body: some View {
		HStack(spacing: 6) {
			Image(systemName: "checkmark")
				.font(.system(size: 11, weight: .bold))
				.foregroundStyle(Palette.green)
			Text("Copied")
				.font(.system(.footnote, weight: .medium))
				.foregroundStyle(Palette.text)
		}
		.padding(.horizontal, 12)
		.frame(height: 30)
		.background(Palette.sheet, in: .capsule)
		.overlay { Capsule().strokeBorder(Palette.border, lineWidth: 1) }
		.accessibilityHidden(true)
	}
}
