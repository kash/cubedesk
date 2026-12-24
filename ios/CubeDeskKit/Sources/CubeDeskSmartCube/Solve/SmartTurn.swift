import CubeDeskPuzzles
import Foundation

public struct SmartTurn: Hashable, Sendable {
	public let turn: CubeTurn
	public let completedAt: Date

	public init(_ turn: CubeTurn, completedAt: Date) {
		self.turn = turn
		self.completedAt = completedAt
	}
}
