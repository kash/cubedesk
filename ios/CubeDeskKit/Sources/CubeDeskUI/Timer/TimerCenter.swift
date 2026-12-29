import SwiftUI

struct TimerCenter: View {
	let model: TimerModel
	let layout: TimerLayout

	var body: some View {
		GeometryReader { proxy in
			let focused = model.settings.focusMode && !model.usesKeypad
			let gap = focused && layout.isCompactLandscape ? Spacing.m : Spacing.xl
			let top = proxy.frame(in: .global).minY
			let scrambleHeight = layout.focusTimeY - top - layout.timeHeight / 2 - gap
				- (layout.showsDevice ? layout.deviceHeight : 0)
			VStack(spacing: 0) {
				if !focused { Spacer(minLength: Spacing.l) }
				ScrambleText(model: model, largest: layout.scrambleSize)
					.padding(.horizontal, Spacing.margin)
					.fadesWhileTiming(model, reveal: nil)
					.frame(height: focused ? max(0, scrambleHeight) : nil, alignment: .bottom)
					.layoutPriority(1)
				if layout.showsDevice {
					DevicePanel(model: model)
						.frame(height: layout.deviceHeight)
				}
				TimeDisplay(model: model, maximumSize: layout.timeSize)
					.frame(height: layout.timeHeight)
					.padding(.top, gap)
				ResultArea(model: model)
				Spacer(minLength: 0)
			}
			.frame(maxWidth: .infinity, maxHeight: .infinity)
			.offset(x: focused ? layout.focusOffsetX : 0)
		}
		.onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { model.touches.holdRegion = $0 }
	}
}
