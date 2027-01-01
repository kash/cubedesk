import CubeDeskData
import CubeDeskSmartCube
import CubeDeskUI
import Foundation

@MainActor
enum LaunchOptions {
	#if DEBUG
	private static let environment = ProcessInfo.processInfo.environment

	private static let previewsWelcome = ProcessInfo.processInfo.arguments.contains("--preview-welcome")
	static let skipsWelcome = !previewsWelcome && environment["CUBEDESK_SKIP_WELCOME"] == "1"
	static let preferences: UserDefaults = {
		guard previewsWelcome else { return .standard }
		let suite = "CubeDeskWelcomePreview"
		let defaults = UserDefaults(suiteName: suite)!
		defaults.removePersistentDomain(forName: suite)
		return defaults
	}()

	static func makeModel() -> AppModel {
		let data: AppEnvironment
		if previewsWelcome {
			data = .preview(nil)
		} else {
			data = environment["CUBEDESK_SAMPLE_DATA"] == "1" ? .preview() : .live()
		}
		let simulatesDevices = previewsWelcome || environment["CUBEDESK_SIMULATED_DEVICES"] == "1"
		let model = AppModel(
			environment: data,
			smartCubes: simulatesDevices
				? SmartCubeManager(simulating: [SimulatedSmartCube(puzzle: .cube3x3)], defaults: preferences)
				: SmartCubeManager(),
			smartTimers: simulatesDevices
				? SmartTimerManager(simulating: [SimulatedSmartTimer()], defaults: preferences)
				: SmartTimerManager()
		)
		if let tab = environment["CUBEDESK_TAB"] {
			if tab == "solves" { model.showSolves() }
			else if let selection = AppTab(rawValue: tab == "trainer" ? "train" : tab) { model.tab = selection }
		}
		return model
	}
	#else
	static let skipsWelcome = false
	static let preferences = UserDefaults.standard

	static func makeModel() -> AppModel {
		AppModel(environment: .live())
	}
	#endif
}
