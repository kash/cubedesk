import SwiftUI

struct TimerCenter: View {
	let model: TimerModel
	let layout: TimerLayout
	@ScaledMetric(relativeTo: .title2) private var textScale: CGFloat = 1

	var body: some View {
		GeometryReader { proxy in
			let usesDevice = layout.showsDeviceInCenter
			let available = proxy.size.height - layout.timeSize - layout.resultHeight
			let device = TimerLayout.deviceRange
			let scrambleHeight = layout.scrambleHeight(
				in: usesDevice ? available - device.lowerBound : available, textScale: textScale
			)
			let deviceHeight = min(max(available - scrambleHeight, 0), device.upperBound)
			VStack(spacing: 0) {
				ScrambleArea(model: model, isCompact: layout.isLandscape)
					.frame(height: scrambleHeight)
					.fadesWhileTiming(model)
				if usesDevice {
					DevicePanel(model: model)
						.frame(height: deviceHeight)
				}
				TimeDisplay(model: model, maximumSize: layout.timeSize)
					.frame(height: layout.timeSize)
				ResultArea(model: model, isWide: layout.isLandscape)
					.frame(height: layout.resultHeight)
			}
			.padding(.horizontal, TimerLayout.margin)
			.frame(width: proxy.size.width, height: proxy.size.height)
		}
		.onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { model.touches.holdRegion = $0 }
	}
}
