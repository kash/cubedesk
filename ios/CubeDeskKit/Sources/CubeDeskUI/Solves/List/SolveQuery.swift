import CubeDeskCore

struct SolveQuery: Hashable, Sendable {
	enum Order: String, CaseIterable, Hashable, Sendable {
		case newest = "Newest first"
		case oldest = "Oldest first"
		case fastest = "Fastest first"
		case slowest = "Slowest first"

		var isByDate: Bool { self == .newest || self == .oldest }
	}

	enum Rule: Hashable, Sendable {
		case any, only, none

		func allows(_ value: Bool) -> Bool {
			switch self {
			case .any: true
			case .only: value
			case .none: !value
			}
		}
	}

	struct Condition: Identifiable, Sendable {
		let id: String
		let only: String
		let none: String
		let rule: @Sendable (SolveQuery) -> Rule
		let change: @Sendable (inout SolveQuery, Rule) -> Void

		static let all = [
			Condition(
				id: "Plus two", only: "Only +2", none: "No +2",
				rule: { $0.plusTwo }, change: { $0.plusTwo = $1 }
			),
			Condition(
				id: "DNF", only: "Only DNF", none: "No DNF",
				rule: { $0.dnf }, change: { $0.dnf = $1 }
			),
			Condition(
				id: "Smart cube", only: "Smart cube", none: "Not smart cube",
				rule: { $0.smartCube }, change: { $0.smartCube = $1 }
			),
			Condition(
				id: "Imported", only: "Imported", none: "Not imported",
				rule: { $0.imported }, change: { $0.imported = $1 }
			),
		]
	}

	var eventType: String?
	var sessionID: String?
	var plusTwo = Rule.any
	var dnf = Rule.any
	var smartCube = Rule.any
	var imported = Rule.any
	var order = Order.newest

	var isFiltering: Bool { eventType != nil || !activeConditions.isEmpty }

	var activeConditions: [Condition] {
		Condition.all.filter { $0.rule(self) != .any }
	}

	func title(of condition: Condition) -> String {
		condition.rule(self) == .none ? condition.none : condition.only
	}

	mutating func clearConditions() {
		self = SolveQuery(eventType: eventType, sessionID: sessionID, order: order)
	}

	func matches(_ solve: Solve) -> Bool {
		if let eventType, solve.eventType != eventType { return false }
		if let sessionID, solve.sessionID != sessionID { return false }
		return plusTwo.allows(solve.plusTwo) && dnf.allows(solve.dnf) && smartCube.allows(solve.isSmartCube)
			&& imported.allows(solve.bulk)
	}
}
