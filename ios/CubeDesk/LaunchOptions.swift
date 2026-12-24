import CubeDeskData
import CubeDeskSmartCube
import CubeDeskUI
import Foundation

@MainActor
enum LaunchOptions {
	#if DEBUG
	private static let environment = ProcessInfo.processInfo.environment

	static let skipsWelcome = environment["CUBEDESK_SKIP_WELCOME"] == "1"

	static func makeModel() -> AppModel {
		let usesSampleData = environment["CUBEDESK_SAMPLE_DATA"] == "1"
		let simulatesDevices = environment["CUBEDESK_SIMULATED_DEVICES"] == "1"
		let model = AppModel(
			environment: usesSampleData ? .preview() : .live(),
			smartCubes: simulatesDevices
				? SmartCubeManager(simulating: [SimulatedSmartCube(puzzle: .cube3x3)]) : SmartCubeManager(),
			smartTimers: simulatesDevices
				? SmartTimerManager(simulating: [SimulatedSmartTimer()]) : SmartTimerManager()
		)
		if let tab = environment["CUBEDESK_TAB"].flatMap(AppTab.init) { model.tab = tab }
		return model
	}
	#else
	static let skipsWelcome = false

	static func makeModel() -> AppModel {
		AppModel(environment: .live())
	}
	#endif
}
