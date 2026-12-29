import CubeDeskUI
import UIKit

final class AppDelegate: NSObject, UIApplicationDelegate {
	func application(
		_ application: UIApplication, supportedInterfaceOrientationsFor window: UIWindow?
	) -> UIInterfaceOrientationMask {
		AppOrientation.supported
	}
}
