import SwiftUI

struct ScrambleText: View {
	let model: TimerModel
	let largest: CGFloat
	var practice: PracticeSession?
	@State private var width: CGFloat = 340

	private var scramble: ScrambleModel { model.scramble }

	var body: some View {
		let text = practice?.scramble ?? scramble.text
		ZStack {
			if model.input == .smartCube, model.cube.isConnected {
				SmartScramble(model: model, largest: largest)
					.frame(minHeight: largest * 2.9)
			} else if text.isEmpty {
				Text(scramble.isGenerating ? "Scrambling" : "No scramble")
					.font(.system(.body, weight: .medium))
					.foregroundStyle(Palette.tertiaryText)
					.frame(minHeight: scramble.isGenerating ? largest * 2.9 : nil)
			} else {
				ScrambleLines(
					tokens: practice?.tokens ?? scramble.tokens,
					typeID: practice?.set.event.scramble ?? scramble.typeID, font: model.font, largest: largest, width: $width
				)
				.accessibilityElement(children: .ignore)
				.accessibilityLabel("Scramble, \(practice?.speech ?? scramble.speech)")
				.accessibilityHint("Copies the scramble")
				.accessibilityAddTraits(.isButton)
				.accessibilityAction { model.copyScramble() }
				.accessibilityAction(named: "Previous scramble") { model.perform(.previous) }
				.accessibilityAction(named: "Next scramble") { model.perform(.next) }
				.accessibilityIdentifier("scramble")
			}
		}
		.animation(nil, value: text)
		.offset(x: model.scrambleSlide * 0.7)
		.opacity(model.pressingScramble ? 0.6 : 1)
		.overlay(alignment: .top) {
			Group {
				if model.hasCopiedScramble && practice == nil {
					ScrambleNotice(title: "Copied", symbol: "checkmark")
				} else if let record = model.latest.record {
					ScrambleNotice(title: record.title(eventName: model.event.name), symbol: "trophy.fill")
				}
			}
			.fixedSize(horizontal: false, vertical: true)
			.offset(y: -42)
			.allowsHitTesting(false)
			.accessibilityHidden(true)
			.transition(.drift(y: 6))
		}
		.onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: {
			(practice?.touches ?? model.touches).scrambleRegion = $0.insetBy(dx: 0, dy: -Spacing.m)
		}
		.onChange(of: model.engine.isActive, initial: true) { scramble.setTimerRunning(model.engine.isActive) }
	}
}
