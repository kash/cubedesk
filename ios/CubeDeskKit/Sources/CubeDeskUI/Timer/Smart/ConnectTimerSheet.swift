import CubeDeskSmartCube
import SwiftUI

struct ConnectTimerSheet: View {
	let manager: SmartTimerManager
	@Environment(\.dismiss) private var dismiss

	var body: some View {
		ConnectSheet(title: "Smart timer") {
			SmartTimerVisual(activity: manager.phase == .connected ? .ready : .idle)
				.frame(maxWidth: 260)
				.padding(.vertical, Spacing.xl)
				.accessibilityHidden(true)
			content
		}
		.onAppear {
			if manager.phase == .reconnecting { manager.disconnect(forget: false) }
			if manager.phase == .disconnected { manager.startScanning() }
		}
		.onDisappear {
			manager.stopScanning()
			if manager.phase == .disconnected { manager.reconnectToLastTimer() }
		}
		.onChange(of: manager.phase) {
			guard manager.phase == .connected else { return }
			Haptics.shared.succeed()
			Task {
				try? await Task.sleep(for: .seconds(1))
				if manager.phase == .connected { dismiss() }
			}
		}
	}

	@ViewBuilder
	private var content: some View {
		if let problem = BluetoothProblem(manager.bluetoothAvailability) {
			BluetoothProblemView(problem: problem)
		} else {
			switch manager.phase {
			case .connected:
				ConnectMessage(title: "Connected", detail: manager.timerName)
			case .connecting:
				ConnectMessage(title: "Connecting", detail: "Keep your timer close to your iPhone", isBusy: true)
			case .disconnected, .reconnecting:
				if let error = manager.error {
					ConnectMessage(title: "Couldn't connect", detail: error.message)
					Button("Try again") { manager.startScanning() }
						.buttonStyle(.primary)
				} else {
					DeviceSearch(
						devices: manager.discoveredTimers, prompt: "Turn on your timer",
						tips: [
							"Turn the timer off and on again",
							"Hold it close to your iPhone",
							"Close other apps that may be connected to it",
						],
						connect: manager.connect
					)
				}
			}
		}
	}
}
