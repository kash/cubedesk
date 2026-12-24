import CubeDeskCore
import Foundation

struct StatsGolden: Decodable {
	struct Stat: Equatable {
		let time: Double
		let solveID: String

		init(_ time: Double, _ solve: Solve) {
			self.time = time
			solveID = solve.id
		}

		init(_ row: [Double]) {
			time = row[0]
			solveID = "\(Int(row[1]))"
		}
	}

	struct PersonalBestEvent: Decodable, Equatable {
		let index: Int
		let kind: PersonalBest

		init(index: Int, kind: PersonalBest) {
			self.index = index
			self.kind = kind
		}

		init(from decoder: any Decoder) throws {
			var row = try decoder.unkeyedContainer()
			index = try row.decode(Int.self)
			switch try row.decode(String.self) {
			case "singlePb": kind = .single
			case "avgPb": kind = .average
			default: kind = .singleAndAverage
			}
		}
	}

	struct TimeRow: Decodable {
		let seconds: Double
		let decimals: Int
		let text: String

		init(from decoder: any Decoder) throws {
			var row = try decoder.unkeyedContainer()
			seconds = try row.decode(Double.self)
			decimals = try row.decode(Int.self)
			text = try row.decode(String.self)
		}
	}

	struct EntryRow: Decodable {
		let text: String
		let requirePeriod: Bool
		let expected: EnteredTime?

		init(from decoder: any Decoder) throws {
			var row = try decoder.unkeyedContainer()
			text = try row.decode(String.self)
			requirePeriod = try row.decode(Bool.self)
			guard try !row.decodeNil() else {
				expected = nil
				return
			}
			var result = try row.nestedUnkeyedContainer()
			let seconds = try result.decode(Double.self)
			let plusTwo = try result.decode(Bool.self)
			expected = EnteredTime(seconds: max(seconds, 0), plusTwo: plusTwo, dnf: try result.decode(Bool.self))
		}
	}

	struct History: Decodable {
		let now: Date
		let solves: [Solve]
		let averages: [Int: [Stat?]]
		let overall: Double?
		let best: Stat?
		let worst: Stat?
		let counts: [Int]
		let total: String
		let streak: [Int?]
		let bins: Int
		let distributionLabels: [String]
		let distributionCounts: [Int]
		let sessionDistribution: [Int]
		let trend: [Double]
		let days: [Int]
		let personalBests: [PersonalBestEvent]

		enum CodingKeys: CodingKey {
			case now, solves, averages, overall, best, worst, counts, total, streak, bins
			case distribution, sessionDistribution, trend, days, personalBests
		}

		init(from decoder: any Decoder) throws {
			let container = try decoder.container(keyedBy: CodingKeys.self)
			now = Date(timeIntervalSince1970: try container.decode(Double.self, forKey: .now) / 1000)
			solves = try container.decode([SolveRow].self, forKey: .solves).enumerated().map { $1.solve(id: "\($0)") }
			averages = try container.decode([Int: [[Double]?]].self, forKey: .averages)
				.mapValues { $0.map { $0.map(Stat.init) } }
			overall = try container.decode(Double?.self, forKey: .overall)
			best = try container.decode([Double]?.self, forKey: .best).map(Stat.init)
			worst = try container.decode([Double]?.self, forKey: .worst).map(Stat.init)
			counts = try container.decode([Int].self, forKey: .counts)
			total = try container.decode(String.self, forKey: .total)
			streak = try container.decode([Int?].self, forKey: .streak)
			bins = try container.decode(Int.self, forKey: .bins)
			let buckets = try container.decode([LabeledCount].self, forKey: .distribution)
			distributionLabels = buckets.map(\.label)
			distributionCounts = buckets.map(\.count)
			sessionDistribution = try container.decode([Int].self, forKey: .sessionDistribution)
			trend = try container.decode([Double].self, forKey: .trend)
			days = try container.decode([Int].self, forKey: .days)
			personalBests = try container.decode([PersonalBestEvent].self, forKey: .personalBests)
		}
	}

	private struct LabeledCount: Decodable {
		let label: String
		let count: Int

		init(from decoder: any Decoder) throws {
			var row = try decoder.unkeyedContainer()
			label = try row.decode(String.self)
			count = try row.decode(Int.self)
		}
	}

	private struct SolveRow: Decodable {
		let rawTime: Double
		let dnf: Bool
		let plusTwo: Bool
		let eventType: String
		let fromTimer: Bool
		let startedAt: Date

		init(from decoder: any Decoder) throws {
			var row = try decoder.unkeyedContainer()
			rawTime = try row.decode(Double.self)
			dnf = try row.decode(Int.self) == 1
			plusTwo = try row.decode(Int.self) == 1
			eventType = try row.decode(String.self)
			fromTimer = try row.decode(Int.self) == 1
			startedAt = Date(timeIntervalSince1970: try row.decode(Double.self) / 1000)
		}

		func solve(id: String) -> Solve {
			Solve(
				id: id, rawTime: rawTime, eventType: eventType, scramble: "", sessionID: nil,
				startedAt: startedAt, endedAt: startedAt, dnf: dnf, plusTwo: plusTwo, fromTimer: fromTimer
			)
		}
	}

	let timeZone: String
	let histories: [History]
	let times: [TimeRow]
	let entries: [EntryRow]

	static func load() throws -> StatsGolden {
		guard let url = Bundle.module.url(forResource: "StatsGolden", withExtension: "json") else {
			throw CocoaError(.fileNoSuchFile)
		}
		return try JSONDecoder().decode(StatsGolden.self, from: Data(contentsOf: url))
	}
}
