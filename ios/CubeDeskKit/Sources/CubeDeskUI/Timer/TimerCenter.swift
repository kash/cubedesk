import SwiftUI

struct TimerCenter: View {
	let model: TimerModel
	let layout: TimerLayout

	var body: some View {
		VStack(spacing: 0) {
			Spacer(minLength: Spacing.l)
			ScrambleText(model: model, largest: layout.scrambleSize)
				.padding(.horizontal, Spacing.margin)
				.fadesWhileTiming(model)
				.layoutPriority(1)
			if model.scramble.isLocked {
				Image(systemName: "lock.fill")
					.font(.system(size: 12, weight: .medium))
					.foregroundStyle(Palette.tertiaryText)
					.padding(.top, Spacing.m)
					.fadesWhileTiming(model)
					.transition(.opacity)
					.accessibilityHidden(true)
			}
			if model.input != .touch {
				DevicePanel(model: model)
					.frame(height: layout.deviceHeight)
			}
			TimeDisplay(model: model, maximumSize: layout.timeSize)
				.frame(height: layout.timeHeight)
				.padding(.top, Spacing.xl)
			ResultArea(model: model)
			Spacer(minLength: 0)
		}
		.frame(maxWidth: .infinity, maxHeight: .infinity)
		.onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { model.touches.holdRegion = $0 }
	}
}
