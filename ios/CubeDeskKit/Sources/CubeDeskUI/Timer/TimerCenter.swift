import SwiftUI

struct TimerCenter: View {
	let model: TimerModel
	let layout: TimerLayout
	@Environment(\.accessibilityReduceMotion) private var reduceMotion

	var body: some View {
		let centered = model.settings.focusMode && !model.showsChrome
		let timeCenter = (layout.showsDevice ? layout.deviceHeight : 0) + Spacing.xl + layout.timeHeight / 2
		VStack(spacing: 0) {
			Spacer(minLength: Spacing.l)
			ScrambleText(model: model, largest: layout.scrambleSize)
				.padding(.horizontal, Spacing.margin)
				.fadesWhileTiming(model, reveal: nil)
				.layoutPriority(1)
			VStack(spacing: 0) {
				if model.input != .touch {
					DevicePanel(model: model)
						.frame(height: layout.deviceHeight)
				}
				TimeDisplay(model: model, maximumSize: layout.timeSize)
					.frame(height: layout.timeHeight)
					.padding(.top, Spacing.xl)
				ResultArea(model: model)
			}
			.visualEffect { content, proxy in
				let bounds = proxy.frame(in: .global)
				return content.offset(
					x: centered ? layout.screenCenter.x - bounds.midX : 0,
					y: centered ? layout.screenCenter.y - bounds.minY - timeCenter : 0
				)
			}
			.animation(reduceMotion ? nil : .smooth(duration: 0.25), value: centered)
			Spacer(minLength: 0)
		}
		.frame(maxWidth: .infinity, maxHeight: .infinity)
		.onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { model.touches.holdRegion = $0 }
	}
}
