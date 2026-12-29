import CubeDeskCore
import CubeDeskData
import CubeDeskPuzzles
import CubeDeskSmartCube
import Observation
import SwiftUI

public enum AppTab: String, Hashable, CaseIterable, Sendable {
	case timer, play, stats, trainer, settings
}

@MainActor
@Observable
public final class AppModel {
	public let environment: AppEnvironment
	public let smartCubes: SmartCubeManager
	public let smartTimers: SmartTimerManager
	public var tab = AppTab.timer {
		didSet { if tab == .timer { Haptics.shared.prepare() } else { Haptics.shared.rest() } }
	}

	var fadesTabBar = false
	var ignoresTaps = false
	var undoLift: CGFloat = 0
	var accountStep: AccountStep?
	var solvesFilter: SolveFilter?
	public var statsFilter: SolveFilter?
	public private(set) var isReady = false
	public private(set) var startError: String?

	@ObservationIgnored private(set) lazy var undo = SolveUndo(library: library)
	@ObservationIgnored public let scrambles = ScrambleProvider.shared
	@ObservationIgnored private var isStarting = false
	@ObservationIgnored let sessionOverviews = SessionOverviewStore()

	public init(
		environment: AppEnvironment,
		smartCubes: SmartCubeManager = SmartCubeManager(),
		smartTimers: SmartTimerManager = SmartTimerManager()
	) {
		self.environment = environment
		self.smartCubes = smartCubes
		self.smartTimers = smartTimers
		Task { await start() }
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

	public func showSolves(for filter: SolveFilter = SolveFilter()) {
		solvesFilter = filter
		tab = .stats
	}

	func showStats(for filter: SolveFilter) {
		solvesFilter = nil
		statsFilter = filter
		tab = .stats
	}
}
