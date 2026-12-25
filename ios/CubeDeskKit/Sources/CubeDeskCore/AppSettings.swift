import Foundation

public struct AppSettings: Hashable, Sendable {
	public var focusMode = false
	public var freezeTime = 0.2
	public var inspection = false
	public var manualEntry = false
	public var inspectionDelay = 15
	public var inverseTimeList = false
	public var hideTimeWhenSolving = false
	public var inspectionAutoStart = false
	public var pbConfetti = true
	public var playInspectionSound = false
	public var zeroOutTimeAfterSolve = false
	public var confirmDeleteSolve = false
	public var timerDecimalPoints = 2
	public var eventType = "333"
	public var sessionID: String?
	public var quickStatBlocks = QuickStatBlock.defaults

	public var device = DeviceSettings()

	public init() {}
}

public struct DeviceSettings: Hashable, Sendable, Codable {
	public var timerInput = TimerInput.touch
	public var timerLayout = TimerLayout.portrait
	public var timerFont = "CubeDesk"
	public var timerStats = QuickStatBlock.timerDefaults
	public var lockedScramble: String?

	public init() {}

	public init(from decoder: any Decoder) throws {
		let container = try decoder.container(keyedBy: CodingKeys.self)
		let defaults = DeviceSettings()
		timerInput = (try? container.decode(TimerInput.self, forKey: .timerInput)) ?? defaults.timerInput
		timerLayout = (try? container.decode(TimerLayout.self, forKey: .timerLayout)) ?? defaults.timerLayout
		timerFont = (try? container.decode(String.self, forKey: .timerFont)) ?? defaults.timerFont
		timerStats = (try? container.decode([QuickStatBlock].self, forKey: .timerStats)) ?? defaults.timerStats
		lockedScramble = try? container.decodeIfPresent(String.self, forKey: .lockedScramble)
	}

	public enum TimerInput: String, Hashable, Sendable, Codable, CaseIterable {
		case touch = "keyboard"
		case smartCube = "smart"
		case smartTimer = "smarttimer"
	}

	public enum TimerLayout: String, Hashable, Sendable, Codable, CaseIterable {
		case portrait, landscape
	}
}
