import CubeDeskCore
import SwiftUI

struct TimerFontScreen: View {
	@Environment(AppModel.self) private var model
	@Environment(\.verticalSizeClass) private var verticalSizeClass

	var body: some View {
		let layout = verticalSizeClass == .compact ? AnyLayout(HStackLayout(spacing: 0)) : AnyLayout(VStackLayout(spacing: 0))
		layout {
			RunningTime(font: selection, decimals: model.settings.timerDecimalPoints)
				.padding(Spacing.xl)
				.frame(maxWidth: .infinity)
			List {
				SettingsSection {
					ForEach(TimerFont.allCases) { font in
						ChoiceRow(
							title: font.name, font: font.font(size: 19, relativeTo: .body),
							value: TimeFormat.string(12.3456, decimals: model.settings.timerDecimalPoints),
							isSelected: font == selection
						) {
							model.settings.device.timerFont = font.name
						}
					}
				}
			}
			.settingsList()
		}
		.background(Palette.canvas)
		.inlineTitle("Timer font")
		.sensoryFeedback(.selection, trigger: selection)
	}

	private var selection: TimerFont { TimerFont(family: model.settings.device.timerFont) }
}
