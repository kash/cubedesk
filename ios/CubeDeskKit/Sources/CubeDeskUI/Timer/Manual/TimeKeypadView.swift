import CubeDeskCore
import SwiftUI

struct TimeKeypadView: View {
	private static let spacing: CGFloat = 8

	let model: TimerModel

	var body: some View {
		HStack(spacing: Self.spacing) {
			VStack(spacing: Self.spacing) {
				row(1...3)
				row(4...6)
				row(7...9)
				HStack(spacing: Self.spacing) {
					key(.plusTwo, "+2", isOn: model.keypad.plusTwo, tint: Palette.orange, label: "Plus two")
					digit(0)
					key(.dnf, "DNF", isOn: model.keypad.dnf, tint: Palette.red, label: "Did not finish")
				}
			}
			.frame(maxWidth: .infinity)
			VStack(spacing: Self.spacing) {
				KeypadButton(label: "Delete digit", style: .plain) { model.press(.delete) } content: {
					Image(systemName: "delete.left").font(.title3)
				}
				KeypadButton(label: "Save time", style: .primary) { model.press(.save) } content: {
					Image(systemName: "checkmark").font(.title2.weight(.semibold))
				}
				.opacity(model.keypad.entry == nil ? 0.35 : 1)
				.animation(Motion.press, value: model.keypad.entry == nil)
			}
			.frame(width: 84)
		}
		.dynamicTypeSize(...DynamicTypeSize.accessibility1)
	}

	private func row(_ digits: ClosedRange<Int>) -> some View {
		HStack(spacing: Self.spacing) {
			ForEach(digits, id: \.self) { digit($0) }
		}
	}

	private func digit(_ digit: Int) -> some View {
		KeypadButton(label: "\(digit)", style: .plain) { model.press(.digit(digit)) } content: {
			Text("\(digit)").font(model.font.font(size: 26, weight: .medium, relativeTo: .title2))
		}
	}

	private func key(_ key: KeypadKey, _ title: String, isOn: Bool, tint: Color, label: String) -> some View {
		KeypadButton(label: label, style: isOn ? .tinted(tint) : .quiet) { model.press(key) } content: {
			Text(title).font(.body.weight(.semibold)).lineLimit(1).minimumScaleFactor(0.5)
		}
		.accessibilityAddTraits(isOn ? .isSelected : [])
	}
}
