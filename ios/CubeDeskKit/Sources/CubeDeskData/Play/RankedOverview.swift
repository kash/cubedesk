import Foundation

public struct RankedOverview: Decodable, Sendable {
	public let elo: Int
	public let wins: Int
	public let losses: Int
	public let matches: [Match]

	public struct Match: Decodable, Identifiable, Sendable {
		private struct Opponent: Decodable, Sendable {
			let username: String?
		}

		public let code: String
		public let won: Bool
		public let score: [Int]?
		public let reason: String?
		public let eloChange: Int?
		public let refunded: Bool
		private let opponent: Opponent?
		private let endedAt: String?

		public var id: String { code }
		public var date: Date? { endedAt.flatMap(ServerDate.parse) }
		public var opponentName: String? {
			guard let name = opponent?.username, !name.isEmpty else { return nil }
			return name
		}
	}
}

extension AccountStore {
	public func rankedOverview() async throws -> RankedOverview {
		try await authorizedClient().query("match.rankedOverview")
	}
}
