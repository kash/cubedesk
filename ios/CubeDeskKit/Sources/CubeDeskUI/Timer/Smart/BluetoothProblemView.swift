import CubeDeskSmartCube
import SwiftUI

enum BluetoothProblem {
	case off, denied, unsupported

	init?(_ availability: BluetoothAvailability) {
		switch availability {
		case .poweredOff: self = .off
		case .unauthorized: self = .denied
		case .unsupported: self = .unsupported
		default: return nil
		}
	}
}

struct BluetoothProblemView: View {
	let problem: BluetoothProblem
	@Environment(\.openURL) private var openURL

	var body: some View {
		VStack(spacing: Spacing.xl) {
			switch problem {
			case .off:
				ConnectMessage(title: "Bluetooth is off", detail: "Turn it on in Control Center or Settings")
			case .denied:
				ConnectMessage(title: "Bluetooth isn't allowed", detail: "Allow Bluetooth for CubeDesk in Settings to connect")
				Button("Open Settings") {
					if let url = URL(string: UIApplication.openSettingsURLString) { openURL(url) }
				}
				.buttonStyle(.primary)
			case .unsupported:
				ConnectMessage(title: "Bluetooth isn't available", detail: "This device can't connect to smart cubes or timers")
			}
		}
	}
}
