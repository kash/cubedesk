import Foundation

public struct SolveDetails: Hashable, Sendable {
	public var notes: String?
	public var inspectionTime: Double?
	public var smartDeviceID: String?
	public var smartDeviceName: String?
	public var smartTurnCount: Int?
	public var smartTurns: String?
	public internal(set) var loadedFromServer = false
	public var steps: [SolveStep] = []

	public init() {}
}

public struct SolveStep: Hashable, Sendable, Codable, Identifiable {
	public let id: String
	public let name: String
	public let parentName: String?
	public let index: Int
	public let turnCount: Int
	public let turns: String?
	public let totalTime: Double?
	public let turnsPerSecond: Double?
	public let recognitionTime: Double?
	public let ollCase: String?
	public let pllCase: String?
	public let skipped: Bool

	enum CodingKeys: String, CodingKey {
		case id
		case name = "step_name"
		case parentName = "parent_name"
		case index = "step_index"
		case turnCount = "turn_count"
		case turns
		case totalTime = "total_time"
		case turnsPerSecond = "tps"
		case recognitionTime = "recognition_time"
		case ollCase = "oll_case_key"
		case pllCase = "pll_case_key"
		case skipped
	}
}
