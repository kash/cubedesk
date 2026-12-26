import CubeDeskCore
import SwiftUI

struct TimeKeypadView: View {
	let model: TimerModel

	var body: some View {
		VStack(spacing: Spacing.s) {
			VStack(spacing: 0) {
				row(1...3)
				row(4...6)
				row(7...9)
				HStack(spacing: 0) {
					key(.plusTwo, "+2", isOn: model.keypad.plusTwo, tint: Palette.orange, label: "Plus two")
					digit(0)
					key(.dnf, "DNF", isOn: model.keypad.dnf, tint: Palette.red, label: "Did not finish")
				}
			}
			HStack(spacing: Spacing.s) {
				KeypadButton(label: "Delete digit", style: .quiet) { model.press(.delete) } content: {
					Image(systemName: "delete.left").font(.system(size: 18, weight: .medium))
				}
				.frame(width: 96)
				KeypadButton(label: "Save time", style: .primary) { model.press(.save) } content: {
					Text("Save").font(.system(.body, weight: .medium))
				}
				.opacity(model.keypad.entry == nil ? 0.3 : 1)
				.animation(Motion.press, value: model.keypad.entry == nil)
			}
			.frame(height: ControlHeight.regular)
		}
		.dynamicTypeSize(...DynamicTypeSize.xxLarge)
	}

	private func row(_ digits: ClosedRange<Int>) -> some View {
		HStack(spacing: 0) {
			ForEach(digits, id: \.self) { digit($0) }
		}
	}

	private func digit(_ digit: Int) -> some View {
		KeypadButton(label: "\(digit)", style: .plain) { model.press(.digit(digit)) } content: {
			Text("\(digit)").numerals(24, weight: .regular, relativeTo: .title)
		}
	}

	private func key(_ key: KeypadKey, _ title: String, isOn: Bool, tint: Color, label: String) -> some View {
		KeypadButton(label: label, style: isOn ? .tinted(tint) : .plain) { model.press(key) } content: {
			Text(title)
				.font(.system(.body, weight: .medium))
				.foregroundStyle(isOn ? tint : Palette.secondaryText)
				.lineLimit(1)
				.minimumScaleFactor(0.5)
		}
		.accessibilityAddTraits(isOn ? .isSelected : [])
	}
}
