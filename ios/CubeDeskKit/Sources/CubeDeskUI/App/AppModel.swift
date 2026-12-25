import CubeDeskCore
import CubeDeskData
import CubeDeskPuzzles
import CubeDeskSmartCube
import Observation
import SwiftUI

public enum AppTab: String, Hashable, CaseIterable, Sendable {
	case timer, solves, stats, settings
}

@MainActor
@Observable
public final class AppModel {
	public let environment: AppEnvironment
	public let smartCubes: SmartCubeManager
	public let smartTimers: SmartTimerManager
	public var tab = AppTab.timer
	var fadesTabBar = false
	var ignoresTaps = false
	var undoLift: CGFloat = 0
	var accountStep: AccountStep?
	public var statsFilter: SolveFilter?
	public private(set) var isReady = false
	public private(set) var startError: String?

	@ObservationIgnored private(set) lazy var undo = SolveUndo(library: library)
	@ObservationIgnored public let scrambles = ScrambleProvider.shared
	@ObservationIgnored private var isStarting = false

	public init(
		environment: AppEnvironment,
		smartCubes: SmartCubeManager = SmartCubeManager(),
		smartTimers: SmartTimerManager = SmartTimerManager()
	) {
		self.environment = environment
		self.smartCubes = smartCubes
		self.smartTimers = smartTimers
	}

	public var library: Library { environment.library }
	public var settings: SettingsStore { environment.settings }
	public var account: AccountStore { environment.account }
	public var sync: SyncEngine { environment.sync }

	public func start() async {
		if isReady || isStarting { return }
		isStarting = true
		defer { isStarting = false }
		do {
			try await environment.start()
			startError = nil
			isReady = true
		} catch {
			startError = error.localizedDescription
		}
	}

	func showStats(for filter: SolveFilter) {
		statsFilter = filter
		tab = .stats
	}

}
