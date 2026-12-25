import SwiftUI

struct LandscapeTimer: View {
	let model: TimerModel
	let layout: TimerLayout

	var body: some View {
		HStack(spacing: Spacing.xl) {
			VStack(alignment: .leading, spacing: Spacing.m) {
				TimerTitles(model: model)
				ScrambleBlock(model: model, layout: layout)
				if layout.showsDevice {
					DevicePanel(model: model)
						.frame(height: layout.deviceHeight)
				}
			}
			.fadesWhileTiming(model)
			.frame(width: layout.sideWidth)
			.padding(.top, Spacing.m)
			VStack(spacing: 0) {
				Spacer(minLength: 0)
				TimeSlot(height: layout.capHeight(layout.restingFontSize))
				ResultArea(model: model, layout: layout)
				Spacer(minLength: 0)
			}
			.frame(maxWidth: .infinity, maxHeight: .infinity)
			.onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { model.touches.holdRegion = $0 }
			if model.usesKeypad {
				TimeKeypadView(model: model)
					.frame(width: layout.statWidth)
					.padding(.vertical, Spacing.m)
			} else {
				VStack(alignment: .trailing, spacing: Spacing.m) {
					TimerHeaderButtons(model: model)
					Spacer(minLength: 0)
					if layout.showsStats { SessionColumn(model: model) }
				}
				.fadesWhileTiming(model)
				.frame(width: max(layout.statWidth, ControlHeight.compact), alignment: .trailing)
				.padding(.vertical, Spacing.m)
			}
		}
	}
}
