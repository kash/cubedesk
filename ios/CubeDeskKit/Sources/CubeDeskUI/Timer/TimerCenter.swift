import SwiftUI

struct TimerCenter: View {
	let model: TimerModel
	let layout: TimerLayout

	var body: some View {
		VStack(spacing: 0) {
			Spacer(minLength: 0)
			RecordBadge(model: model)
			ScrambleText(model: model, largest: layout.scrambleSize)
				.padding(.horizontal, Spacing.margin)
				.fadesWhileTiming(model)
				.layoutPriority(1)
			if !model.settings.focusMode {
				ScrambleActions(model: model)
					.padding(.top, Spacing.s)
					.fadesWhileTiming(model)
			}
			if model.input != .touch {
				DevicePanel(model: model)
					.frame(height: layout.deviceHeight)
			}
			TimeDisplay(model: model, maximumSize: layout.timeSize)
				.frame(height: layout.timeHeight)
				.padding(.top, model.settings.focusMode ? Spacing.xl : Spacing.xs)
			ResultArea(model: model)
			Spacer(minLength: 0)
		}
		.frame(maxWidth: .infinity, maxHeight: .infinity)
		.onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { model.touches.holdRegion = $0 }
	}
}
