import CubeDeskCore
import SwiftUI

struct HoldTimeScreen: View {
	@Environment(AppModel.self) private var model
	@Environment(\.verticalSizeClass) private var verticalSizeClass

	var body: some View {
		let isWide = verticalSizeClass == .compact
		let layout = isWide ? AnyLayout(HStackLayout(spacing: Spacing.xl)) : AnyLayout(VStackLayout(spacing: Spacing.xl))
		SettingsPage("Hold time", subtitle: "How long you hold before the time turns green and the timer is ready.") {
			layout {
				PracticeArea(
					holdTime: model.settings.freezeTime, font: TimerFont(family: model.settings.device.timerFont),
					decimals: model.settings.timerDecimalPoints
				)
				.frame(minHeight: isWide ? 150 : 232)
				slider
			}
		}
	}

	private var slider: some View {
		let seconds = model.settings.freezeTime
		return VStack(alignment: .leading, spacing: Spacing.s) {
			AdaptiveRow {
				SettingLabel("Hold for")
			} trailing: {
				Text(TimeFormat.duration(seconds))
					.numerals(20, relativeTo: .title3)
					.foregroundStyle(Palette.text)
					.contentTransition(.numericText(value: seconds))
					.animation(Motion.snappy, value: seconds)
			}
			.accessibilityHidden(true)
			Slider(value: value, in: HoldTime.range(including: seconds), step: HoldTime.step) { Text("Hold time") }
				.tint(Palette.white)
				.accessibilityValue(HoldTime.spoken(seconds))
		}
		.sensoryFeedback(.selection, trigger: seconds)
	}

	private var value: Binding<Double> {
		Binding { model.settings.freezeTime } set: { model.settings.freezeTime = HoldTime.rounded($0) }
	}
}
