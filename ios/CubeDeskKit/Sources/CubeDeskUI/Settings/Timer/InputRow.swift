import CubeDeskCore
import SwiftUI

struct InputRow: View {
	@Environment(AppModel.self) private var model

	var body: some View {
		VStack(alignment: .leading, spacing: Spacing.m) {
			SettingLabel("Input")
			HStack(spacing: Spacing.s) {
				ForEach(DeviceSettings.TimerInput.allCases, id: \.self) { input in
					InputChoice(input: input, isSelected: input == selection) { choose(input) }
				}
			}
			.accessibilityElement(children: .contain)
			.accessibilityLabel("Input")
			Text(selection.explanation)
				.font(.footnote)
				.foregroundStyle(Palette.secondaryText)
				.fixedSize(horizontal: false, vertical: true)
				.contentTransition(.opacity)
				.animation(Motion.fade, value: selection)
		}
		.settingRow()
	}

	private var selection: DeviceSettings.TimerInput { model.settings.device.timerInput }

	private func choose(_ input: DeviceSettings.TimerInput) {
		if input == selection { return }
		Haptics.shared.select()
		withAnimation(Motion.snappy) { model.settings.device.timerInput = input }
	}
}

private struct InputChoice: View {
	let input: DeviceSettings.TimerInput
	let isSelected: Bool
	let action: () -> Void

	var body: some View {
		let shape = RoundedRectangle(cornerRadius: Radius.card, style: .continuous)
		Button(action: action) {
			VStack(spacing: Spacing.s) {
				Image(systemName: input.symbol)
					.font(.system(size: 21, weight: .regular))
					.symbolVariant(isSelected ? .fill : .none)
					.foregroundStyle(isSelected ? input.tint : Palette.secondaryText)
					.frame(height: 26)
				Text(input.title)
					.font(.system(.footnote, weight: isSelected ? .medium : .regular))
					.foregroundStyle(isSelected ? Palette.text : Palette.secondaryText)
					.lineLimit(1)
					.minimumScaleFactor(0.8)
			}
			.padding(.horizontal, Spacing.xs)
			.frame(maxWidth: .infinity, minHeight: 78)
			.background(isSelected ? input.tint.opacity(0.1) : .clear, in: shape)
			.overlay { shape.strokeBorder(isSelected ? input.tint.opacity(0.5) : Palette.line, lineWidth: 1) }
			.contentShape(shape)
		}
		.buttonStyle(PressFadeStyle())
		.dynamicTypeSize(...DynamicTypeSize.xxLarge)
		.accessibilityAddTraits(isSelected ? .isSelected : [])
	}
}

extension DeviceSettings.TimerInput {
	fileprivate var title: String {
		switch self {
		case .touch: "Touch"
		case .smartCube: "Smart cube"
		case .smartTimer: "Smart timer"
		}
	}

	fileprivate var symbol: String {
		switch self {
		case .touch: "hand.tap"
		case .smartCube: "cube"
		case .smartTimer: "timer"
		}
	}

	fileprivate var tint: Color {
		switch self {
		case .touch: Palette.series[0]
		case .smartCube: Palette.series[1]
		case .smartTimer: Palette.series[2]
		}
	}

	fileprivate var explanation: String {
		switch self {
		case .touch: "Hold the screen, let go to start, tap to stop."
		case .smartCube: "Your first turn starts the time. Solving the cube stops it."
		case .smartTimer: "Your Bluetooth timer starts and stops the time."
		}
	}
}
