import CubeDeskCore
import Foundation

public struct SampleData: Sendable {
	public var sessions: [Session]
	public var solves: [Solve]

	public init(sessions: [Session], solves: [Solve]) {
		self.sessions = sessions
		self.solves = solves
	}

	public static func generate(solveCount: Int = 1200, seed: UInt64 = 7, endingAt end: Date = .now) -> SampleData {
		var random = SeededRandom(seed: seed)
		let day: TimeInterval = 86_400
		let plans = [
			Plan(name: "Main session", eventType: "333", share: 0.7, best: 11.2, start: 19.5),
			Plan(name: "2x2 practice", eventType: "222", share: 0.12, best: 3.1, start: 6.2),
			Plan(name: "One-handed", eventType: "333oh", share: 0.08, best: 21.4, start: 34),
			Plan(name: "Big cubes", eventType: "444", share: 0.06, best: 44, start: 71),
			Plan(name: "Pyraminx", eventType: "pyram", share: 0.04, best: 4.6, start: 9.3),
		]

		var sessions: [Session] = []
		var solves: [Solve] = []
		for (index, plan) in plans.enumerated() {
			let session = Session(
				id: random.uuid(), name: plan.name, order: index,
				createdAt: end.addingTimeInterval(-day * Double(120 + index))
			)
			sessions.append(session)
			let count = max(1, Int(Double(solveCount) * plan.share))
			var moment = end.addingTimeInterval(-Double(index) * 1800)
			for position in 0..<count {
				let progress = 1 - Double(position) / Double(count)
				solves.append(plan.solve(progress: progress, endedAt: moment, sessionID: session.id, &random))
				let isNewSitting = Double.random(in: 0..<1, using: &random) < 0.03
				moment -= isNewSitting ? .random(in: 0.3...1.8, using: &random) * day : .random(in: 25...70, using: &random)
			}
		}
		return SampleData(sessions: sessions, solves: solves)
	}
}

private struct Plan {
	let name: String
	let eventType: String
	let share: Double
	let best: Double
	let start: Double

	func solve(progress: Double, endedAt: Date, sessionID: String, _ random: inout SeededRandom) -> Solve {
		let typical = best * 1.25 + (start - best * 1.25) * pow(1 - progress, 1.6)
		let spread = exp(random.normal() * 0.11 + 0.01)
		let time = max(best, (typical * spread * 1000).rounded() / 1000)
		let roll = Double.random(in: 0..<1, using: &random)
		return Solve(
			id: random.uuid(),
			rawTime: time,
			eventType: eventType,
			scramble: scramble(&random),
			sessionID: sessionID,
			startedAt: endedAt.addingTimeInterval(-time),
			endedAt: endedAt,
			createdAt: endedAt,
			dnf: roll < 0.012,
			plusTwo: roll > 0.975
		)
	}

	private func scramble(_ random: inout SeededRandom) -> String {
		let (faces, length): ([String], Int) =
			switch eventType {
			case "222": (["R", "U", "F"], 9)
			case "444": (["R", "U", "F", "L", "D", "B", "Rw", "Uw", "Fw"], 44)
			case "pyram": (["R", "U", "L", "B"], 11)
			default: (["R", "U", "F", "L", "D", "B"], 20)
			}
		let turns = eventType == "pyram" ? ["", "'"] : ["", "'", "2"]
		var moves: [String] = []
		var last = ""
		while moves.count < length {
			let face = faces.randomElement(using: &random) ?? "R"
			if face.first == last.first { continue }
			last = face
			moves.append(face + (turns.randomElement(using: &random) ?? ""))
		}
		return moves.joined(separator: " ")
	}
}

private struct SeededRandom: RandomNumberGenerator {
	private var state: UInt64

	init(seed: UInt64) {
		state = seed
	}

	mutating func next() -> UInt64 {
		state &+= 0x9E37_79B9_7F4A_7C15
		var value = state
		value = (value ^ (value >> 30)) &* 0xBF58_476D_1CE4_E5B9
		value = (value ^ (value >> 27)) &* 0x94D0_49BB_1331_11EB
		return value ^ (value >> 31)
	}

	mutating func normal() -> Double {
		let first = Double.random(in: .leastNonzeroMagnitude..<1, using: &self)
		let second = Double.random(in: 0..<1, using: &self)
		return (-2 * log(first)).squareRoot() * cos(2 * .pi * second)
	}

	mutating func uuid() -> String {
		let high = String(format: "%016llx", (next() & ~0xF000) | 0x4000)
		let low = String(format: "%016llx", (next() & 0x3FFF_FFFF_FFFF_FFFF) | 0x8000_0000_0000_0000)
		let digits = Array(high + low)
		return [0..<8, 8..<12, 12..<16, 16..<20, 20..<32].map { String(digits[$0]) }.joined(separator: "-")
	}
}
