import SwiftUI

struct PortraitTimer: View {
	let model: TimerModel
	let layout: TimerLayout

	var body: some View {
		VStack(spacing: 0) {
			TimerHeader(model: model)
				.padding(.horizontal, Spacing.margin)
				.padding(.top, Spacing.xs)
			hold
				.onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { model.touches.holdRegion = $0 }
			if model.usesKeypad {
				TimeKeypadView(model: model)
					.frame(height: layout.keypadHeight)
					.padding(.horizontal, Spacing.margin)
					.padding(.bottom, Spacing.m)
					.transition(.opacity)
			} else if layout.showsStats {
				SessionStrip(model: model, showsTrace: layout.showsTrace)
					.frame(height: layout.stripHeight)
					.fadesWhileTiming(model)
					.transition(.opacity)
			}
		}
		.animation(Motion.smooth, value: layout)
	}

	private var hold: some View {
		VStack(spacing: 0) {
			ScrambleBlock(model: model, layout: layout)
				.frame(height: layout.scrambleHeight)
				.padding(.horizontal, Spacing.margin)
				.padding(.top, Spacing.m)
				.fadesWhileTiming(model)
			if layout.showsDevice {
				DevicePanel(model: model)
					.frame(height: layout.deviceHeight)
			}
			Spacer(minLength: 0)
			TimeSlot(height: layout.capHeight(layout.restingFontSize))
			ResultArea(model: model, layout: layout)
			Spacer(minLength: 0)
		}
		.frame(maxWidth: .infinity, maxHeight: .infinity)
	}
}
