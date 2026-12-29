import Foundation

public struct RankedMatch: Sendable {
	public struct Time: Decodable, Sendable {
		public let time: Double
		public let dnf: Bool
		public let plus_two: Bool

		public func beats(_ other: Time) -> Bool {
			!dnf && (other.dnf || time < other.time)
		}
	}

	public struct Player: Decodable, Sendable {
		private struct User: Decodable {
			let username: String?
		}

		let user_id: String
		private let user: User
		private let disconnected_at: String?
		private let has_pending_solve: Bool?
		public let solves: [Time]
		public var name: String { user.username ?? "Opponent" }
		public var disconnected: Bool { disconnected_at != nil }
		public var finishedRound: Bool { has_pending_solve == true }
		public var solveCount: Int { solves.count + (finishedRound ? 1 : 0) }
	}

	public struct Rating: Decodable, Sendable {
		let player_id: String
		public let elo_change: Int
		public let player_new_elo_rating: Int
	}

	public let id: String
	public let code: String
	public let me: Player
	public let opponent: Player
	public let score: Int
	public let opponentScore: Int
	public let rating: Rating?
	public let ended: Bool
	public let aborted: Bool
	public let won: Bool
	public let reason: String?
	public let versionMismatch: Bool

	public var completed: Int { min(me.solves.count, opponent.solves.count) }
	public var waiting: Bool { me.solves.count > completed }
	public var canAbort: Bool { me.solveCount == 0 && opponent.solveCount == 0 }

	init?(_ update: MatchUpdate, userID: String) {
		let match = update.match
		guard match.match_session.rated, match.match_session.game_options.event_type == "333",
			let me = match.participants.first(where: { $0.user_id == userID }),
			let opponent = match.participants.first(where: { $0.user_id != userID })
		else { return nil }
		id = match.id
		code = match.link_code
		self.me = me
		self.opponent = opponent
		score = update.standings.first { $0.userId == userID }?.points ?? 0
		opponentScore = update.standings.first { $0.userId == opponent.user_id }?.points ?? 0
		rating = match.elo_log.first { $0.player_id == userID }
		ended = match.ended_at != nil
		aborted = match.aborted
		won = match.winner_id == userID
		reason = match.end_reason
		versionMismatch = update.scrambleVersionMismatch == true
	}
}

struct MatchUpdate: Decodable {
	struct Match: Decodable {
		struct Session: Decodable {
			struct Options: Decodable {
				let event_type: String
			}

			let rated: Bool
			let game_options: Options
		}

		let id: String
		let link_code: String
		let winner_id: String?
		let ended_at: String?
		let end_reason: String?
		let aborted: Bool
		let participants: [RankedMatch.Player]
		let elo_log: [RankedMatch.Rating]
		let match_session: Session
	}

	struct Standing: Decodable {
		let userId: String
		let points: Int
	}

	let match: Match
	let standings: [Standing]
	let scrambleVersionMismatch: Bool?
}
