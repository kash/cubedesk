import SwiftUI

struct LandscapeTimer: View {
	let model: TimerModel
	let layout: TimerLayout

	var body: some View {
		HStack(spacing: Spacing.l) {
			VStack(spacing: 0) {
				TimerHeader(model: model)
					.frame(height: TimerLayout.headerHeight)
				TimerCenter(model: model, layout: layout)
			}
			if model.usesKeypad {
				TimeKeypadView(model: model)
					.frame(width: layout.modulesWidth)
					.padding(.vertical, Spacing.m)
			} else if model.settings.focusMode {
				if layout.showsDeviceAside {
					DevicePanel(model: model)
						.frame(width: layout.modulesWidth)
						.padding(.vertical, Spacing.m)
				}
			} else {
				ModulePager(model: model, showsDevice: layout.showsDeviceAside)
					.frame(width: layout.modulesWidth)
					.padding(.vertical, Spacing.s)
			}
		}
		.padding(.horizontal, Spacing.s)
	}
}
