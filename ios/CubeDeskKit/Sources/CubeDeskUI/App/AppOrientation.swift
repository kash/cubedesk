import CubeDeskCore
import UIKit

@MainActor
public enum AppOrientation {
	public private(set) static var supported = UIInterfaceOrientationMask.portrait

	static func apply(_ layout: DeviceSettings.TimerLayout) {
		let mask: UIInterfaceOrientationMask = layout == .landscape ? .landscape : .portrait
		supported = mask
		for case let scene as UIWindowScene in UIApplication.shared.connectedScenes {
			for window in scene.windows {
				window.rootViewController?.setNeedsUpdateOfSupportedInterfaceOrientations()
			}
			let isLandscape = scene.effectiveGeometry.interfaceOrientation.isLandscape
			if isLandscape != (layout == .landscape) {
				scene.requestGeometryUpdate(.iOS(interfaceOrientations: mask))
			}
		}
	}
}
