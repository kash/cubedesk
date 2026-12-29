import SwiftUI

struct DevicePanel: View {
	let model: TimerModel

	var body: some View {
		panel.dynamicTypeSize(...DynamicTypeSize.xxLarge)
	}

	@ViewBuilder
	private var panel: some View {
		switch model.input {
		case .smartCube: SmartCubePanel(model: model)
		case .smartTimer: SmartTimerPanel(model: model)
		case .touch: EmptyView()
		}
	}
}

struct DevicePanelLayout<Device: View, Status: View>: View {
	@ViewBuilder let device: Device
	@ViewBuilder let status: Status
	@Environment(\.verticalSizeClass) private var verticalSizeClass

	var body: some View {
		let layout = verticalSizeClass == .compact
			? AnyLayout(HStackLayout(spacing: Spacing.s)) : AnyLayout(VStackLayout(spacing: Spacing.xs))
		layout {
			device
			status.frame(height: ControlHeight.small)
		}
		.frame(maxHeight: .infinity)
	}
}
