import Foundation

public enum SmartDeviceError: Error, Equatable, Sendable {
	case bluetoothUnavailable
	case unsupportedCube
	case unreadableState
	case wrongMACAddress
	case notATimer
	case timerInsteadOfCube
	case cubeInsteadOfTimer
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
			"This doesn't look like a GAN Smart Timer."
		case .timerInsteadOfCube:
			"That's a smart timer, not a cube. To use it, set the timer input to Smart timer."
		case .cubeInsteadOfTimer:
			"That's a smart cube, not a timer. To use it, set the timer input to Smart cube."
		case .cubeConnectionFailed: "Couldn't connect to your smart cube"
		case .timerConnectionFailed: "Couldn't connect to your smart timer"
		}
	}
}
