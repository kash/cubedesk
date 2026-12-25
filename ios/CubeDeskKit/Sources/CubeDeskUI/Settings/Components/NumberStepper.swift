import SwiftUI

struct NumberStepper: View {
	let title: String
	@Binding var value: Int
	let range: ClosedRange<Int>

	var body: some View {
		HStack(spacing: 0) {
			button("minus", by: -1)
			Text("\(value)")
				.numerals(28)
				.foregroundStyle(Palette.text)
				.contentTransition(.numericText(value: Double(value)))
				.frame(minWidth: 40)
			button("plus", by: 1)
		}
		.background(Palette.surface, in: .capsule)
		.dynamicTypeSize(...DynamicTypeSize.xxLarge)
		.animation(Motion.snappy, value: value)
		.sensoryFeedback(.selection, trigger: value)
		.accessibilityElement()
		.accessibilityLabel(title)
		.accessibilityValue("\(value)")
		.accessibilityAdjustableAction { direction in
			switch direction {
			case .increment: change(by: 1)
			case .decrement: change(by: -1)
			@unknown default: break
			}
		}
	}

	private func button(_ symbol: String, by amount: Int) -> some View {
		Button { change(by: amount) } label: {
			Image(systemName: symbol)
				.font(.system(size: 15, weight: .bold))
				.foregroundStyle(Palette.text)
				.frame(width: ControlHeight.compact, height: ControlHeight.compact)
				.contentShape(.rect)
		}
		.buttonStyle(PressFadeStyle())
		.buttonRepeatBehavior(.enabled)
		.opacity(range.contains(value + amount) ? 1 : 0.3)
	}

	private func change(by amount: Int) {
		value = min(max(value + amount, range.lowerBound), range.upperBound)
	}
}
