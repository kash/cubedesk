import Foundation

public enum SmartDeviceError: Error, Equatable, Sendable {
	case bluetoothUnavailable
	case unsupportedCube
	case unreadableState
	case wrongMACAddress
	case notATimer
	case cubeConnectionFailed
	case timerConnectionFailed

	public var message: String {
		switch self {
		case .bluetoothUnavailable: "Bluetooth is not available."
		case .unsupportedCube: "This smart cube isn't supported yet."
		case .unreadableState: "Couldn't read your cube's state."
		case .wrongMACAddress:
			"Couldn't read your cube's state. Double-check the MAC address you entered."
		case .notATimer:
			"This doesn't look like a GAN Smart Timer. Pick the timer in the device list, not a cube."
		case .cubeConnectionFailed: "Couldn't connect to your smart cube"
		case .timerConnectionFailed: "Couldn't connect to your smart timer"
		}
	}
}
