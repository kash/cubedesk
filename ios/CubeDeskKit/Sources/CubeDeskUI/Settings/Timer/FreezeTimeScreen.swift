import SwiftUI

struct FreezeTimeScreen: View {
	@Environment(AppModel.self) private var model
	@Environment(\.verticalSizeClass) private var verticalSizeClass

	var body: some View {
		let layout = verticalSizeClass == .compact ? AnyLayout(HStackLayout(spacing: 0)) : AnyLayout(VStackLayout(spacing: 0))
		layout {
			HoldDemo(freezeTime: model.settings.freezeTime, font: TimerFont(family: model.settings.device.timerFont))
			controls
				.padding(Spacing.xl)
				.frame(maxWidth: 480)
				.dynamicTypeSize(...(verticalSizeClass == .compact ? .accessibility2 : .accessibility5))
		}
		.background(Palette.canvas)
		.inlineTitle("Freeze time")
	}

	private var controls: some View {
		VStack(spacing: Spacing.m) {
			Text(FreezeTime.text(model.settings.freezeTime))
				.font(.title2.weight(.semibold).monospacedDigit())
				.foregroundStyle(Palette.text)
				.contentTransition(.numericText(value: model.settings.freezeTime))
				.animation(Motion.snappy, value: model.settings.freezeTime)
				.accessibilityHidden(true)
			Slider(value: seconds, in: FreezeTime.range(including: model.settings.freezeTime), step: FreezeTime.step) {
				Text("Freeze time")
			}
			.accessibilityValue(FreezeTime.text(model.settings.freezeTime))
			Text("How long to hold before the timer is ready to start.")
				.font(.footnote)
				.foregroundStyle(Palette.secondaryText)
				.multilineTextAlignment(.center)
				.fixedSize(horizontal: false, vertical: true)
		}
		.sensoryFeedback(.selection, trigger: model.settings.freezeTime)
	}

	private var seconds: Binding<Double> {
		Binding {
			model.settings.freezeTime
		} set: {
			model.settings.freezeTime = FreezeTime.rounded($0)
		}
	}
}
