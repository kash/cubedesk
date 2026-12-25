import CubeDeskCore
import SwiftUI

struct TimerFontScreen: View {
	@Environment(AppModel.self) private var model

	var body: some View {
		let selection = TimerFont(family: model.settings.device.timerFont)
		SettingsPage("Timer font", subtitle: "Changes the time on the timer and your scrambles.") {
			SettingsGroup {
				ForEach(TimerFont.allCases) { font in
					Button { choose(font) } label: {
						TimerFontRow(font: font, decimals: model.settings.timerDecimalPoints, isSelected: font == selection)
					}
					.buttonStyle(PressFadeStyle())
					.accessibilityLabel(font.name)
					.accessibilityAddTraits(font == selection ? .isSelected : [])
				}
			}
		}
	}

	private func choose(_ font: TimerFont) {
		Haptics.shared.select()
		withAnimation(Motion.fade) { model.settings.device.timerFont = font.name }
	}
}

private struct TimerFontRow: View {
	let font: TimerFont
	let decimals: Int
	let isSelected: Bool

	var body: some View {
		AdaptiveRow {
			Text(TimeFormat.string(12.3456, decimals: decimals))
				.font(font.font(size: 36, weight: .medium, relativeTo: .title))
				.foregroundStyle(isSelected ? Palette.text : Palette.secondaryText)
				.lineLimit(1)
				.minimumScaleFactor(0.5)
				.frame(height: 48)
		} trailing: {
			HStack(spacing: Spacing.m) {
				Text(font.name)
					.font(.subheadline)
					.foregroundStyle(isSelected ? Palette.text : Palette.secondaryText)
				Checkmark(isShown: isSelected)
			}
		}
		.settingRow()
	}
}
