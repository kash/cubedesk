import CubeDeskCore
import SwiftUI

struct HoldTimeScreen: View {
	@Environment(AppModel.self) private var model
	@Environment(\.verticalSizeClass) private var verticalSizeClass
	@State private var practice = PracticeTimer()

	var body: some View {
		let isWide = verticalSizeClass == .compact
		let layout = isWide
			? AnyLayout(HStackLayout(spacing: Spacing.xxl)) : AnyLayout(VStackLayout(alignment: .leading, spacing: 0))
		ZStack {
			Backdrop()
			layout {
				if !isWide { heading.opacity(practice.showsControls ? 1 : 0) }
				PracticeArea(practice: practice, holdTime: model.settings.freezeTime, font: font)
				VStack(alignment: .leading, spacing: Spacing.xl) {
					if isWide { heading }
					HoldTimeSlider()
				}
				.frame(maxWidth: isWide ? 300 : .infinity)
				.opacity(practice.showsControls ? 1 : 0)
				.allowsHitTesting(practice.showsControls)
			}
			.padding(.horizontal, Spacing.margin)
			.padding(.bottom, Spacing.xl)
		}
		.animation(practice.grip == .ready ? nil : Motion.fade, value: practice.showsControls)
		.barTitle("Hold time", isShown: false)
		.toolbarBackgroundVisibility(.hidden, for: .navigationBar)
		.background { TabBarFader(isHidden: !practice.showsControls) }
		.onAppear { Haptics.shared.prepare() }
		.onDisappear(perform: practice.reset)
	}

	private var font: TimerFont { TimerFont(family: model.settings.device.timerFont) }

	private var heading: some View {
		VStack(alignment: .leading, spacing: Spacing.xs) {
			Text("Hold time")
				.font(.system(.title, weight: .bold))
				.foregroundStyle(Palette.text)
				.accessibilityAddTraits(.isHeader)
			Text("How long you hold before the screen turns green and the timer is ready.")
				.foregroundStyle(Palette.secondaryText)
		}
		.fixedSize(horizontal: false, vertical: true)
		.dynamicTypeSize(...DynamicTypeSize.accessibility2)
	}
}

private struct HoldTimeSlider: View {
	@Environment(AppModel.self) private var model

	var body: some View {
		let seconds = model.settings.freezeTime
		VStack(alignment: .leading, spacing: Spacing.s) {
			HStack(alignment: .firstTextBaseline, spacing: Spacing.s) {
				Text(TimeFormat.string(seconds))
					.numerals(48, relativeTo: .largeTitle)
					.foregroundStyle(Palette.text)
					.contentTransition(.numericText(value: seconds))
				Text("seconds")
					.font(.system(.body, weight: .medium))
					.foregroundStyle(Palette.secondaryText)
			}
			.animation(Motion.snappy, value: seconds)
			.dynamicTypeSize(...DynamicTypeSize.accessibility1)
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
