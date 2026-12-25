import SwiftUI

struct NumberStepper: View {
	let title: String
	@Binding var value: Int
	let range: ClosedRange<Int>

	var body: some View {
		HStack(spacing: 0) {
			button("minus", by: -1)
			Text("\(value)")
				.numerals(16, relativeTo: .callout)
				.foregroundStyle(Palette.text)
				.contentTransition(.numericText(value: Double(value)))
				.frame(minWidth: 30)
			button("plus", by: 1)
		}
		.outlined()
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
				.font(.system(size: 13, weight: .medium))
				.foregroundStyle(Palette.text)
				.frame(width: ControlHeight.compact, height: ControlHeight.small)
				.contentShape(.rect.inset(by: -3))
		}
		.buttonStyle(PressFadeStyle())
		.buttonRepeatBehavior(.enabled)
		.opacity(range.contains(value + amount) ? 1 : 0.3)
	}

	private func change(by amount: Int) {
		value = min(max(value + amount, range.lowerBound), range.upperBound)
	}
}
