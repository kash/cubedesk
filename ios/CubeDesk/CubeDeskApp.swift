import CubeDeskData
import CubeDeskUI
import SwiftUI

@main
struct CubeDeskApp: App {
	@UIApplicationDelegateAdaptor(AppDelegate.self) private var delegate
	@State private var model = LaunchOptions.makeModel()

	var body: some Scene {
		WindowGroup {
			RootView(model: model, skipsWelcome: LaunchOptions.skipsWelcome)
				.defaultAppStorage(LaunchOptions.preferences)
		}
	}
}
