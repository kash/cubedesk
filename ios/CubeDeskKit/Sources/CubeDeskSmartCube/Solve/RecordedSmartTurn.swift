import Foundation

public struct RecordedSmartTurn: Hashable, Sendable {
	public let turn: String
	public let completedAtMilliseconds: Int

	public init(turn: String, completedAtMilliseconds: Int) {
		self.turn = turn
		self.completedAtMilliseconds = completedAtMilliseconds
	}
}
