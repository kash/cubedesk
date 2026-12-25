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
