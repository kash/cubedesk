#if os(iOS)
import CubeDeskCore
import UIKit

@MainActor
public enum AppOrientation {
	public private(set) static var supported = UIInterfaceOrientationMask.portrait

	static func apply(_ layout: DeviceSettings.TimerLayout) {
		let mask: UIInterfaceOrientationMask = layout == .landscape ? .landscape : .portrait
		if mask == supported { return }
		supported = mask
		for case let scene as UIWindowScene in UIApplication.shared.connectedScenes {
			for window in scene.windows {
				window.rootViewController?.setNeedsUpdateOfSupportedInterfaceOrientations()
			}
			scene.requestGeometryUpdate(.iOS(interfaceOrientations: mask))
		}
	}
}
#endif
