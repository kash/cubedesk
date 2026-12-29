import CubeDeskCore
import UIKit

@MainActor
public enum AppOrientation {
	public private(set) static var supported = UIInterfaceOrientationMask.portrait

	static func apply(_ layout: DeviceSettings.TimerLayout) {
		let mask: UIInterfaceOrientationMask = switch layout {
		case .auto: .allButUpsideDown
		case .portrait: .portrait
		case .landscape: .landscape
		}
		let target: UIInterfaceOrientationMask? = switch layout {
		case .auto: supported == mask ? nil : deviceOrientation
		case .portrait, .landscape: mask
		}
		supported = mask
		for case let scene as UIWindowScene in UIApplication.shared.connectedScenes {
			for window in scene.windows {
				window.rootViewController?.setNeedsUpdateOfSupportedInterfaceOrientations()
			}
			let current = scene.effectiveGeometry.interfaceOrientation
			if let target, !target.contains(UIInterfaceOrientationMask(rawValue: 1 << current.rawValue)) {
				scene.requestGeometryUpdate(.iOS(interfaceOrientations: target))
			}
		}
	}

	private static var deviceOrientation: UIInterfaceOrientationMask? {
		let device = UIDevice.current
		device.beginGeneratingDeviceOrientationNotifications()
		defer { device.endGeneratingDeviceOrientationNotifications() }
		return switch device.orientation {
		case .portrait: .portrait
		case .landscapeLeft: .landscapeRight
		case .landscapeRight: .landscapeLeft
		default: nil
		}
	}
}
