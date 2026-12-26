import CubeDeskSmartCube
import SwiftUI

struct SmartTimerPanel: View {
	let model: TimerModel

	@Environment(\.verticalSizeClass) private var verticalSizeClass

	private var manager: SmartTimerManager { model.smartTimer.manager }

	var body: some View {
		DevicePanelLayout {
			SmartTimerVisual(activity: manager.activity)
				.frame(maxWidth: verticalSizeClass == .compact ? 140 : 230, maxHeight: 58)
				.opacity(manager.phase == .connected ? 1 : 0.5)
				.animation(Motion.fade, value: manager.phase)
		} status: {
			status.fadesWhileTiming(model)
		}
	}

	@ViewBuilder
	private var status: some View {
		switch manager.phase {
		case .connected:
			Menu {
				Button("Disconnect", systemImage: "xmark.circle", role: .destructive) { manager.disconnect() }
			} label: {
				DeviceMenuLabel(name: manager.timerName ?? "Smart timer") { EmptyView() }
			}
			.buttonStyle(PressFadeStyle())
			.accessibilityHint("Smart timer options")
		case .connecting:
			DeviceStatus(text: "Connecting")
		case .reconnecting:
			DeviceStatus(text: "Turn on your timer to reconnect", actionTitle: "Connect") { model.sheet = .connectTimer }
		case .disconnected:
			DeviceStatus(text: "No smart timer connected", actionTitle: "Connect") { model.sheet = .connectTimer }
		}
	}
}
