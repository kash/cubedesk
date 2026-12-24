import Foundation

public struct SolveStepBreakdown: Sendable {
	public struct Group: Identifiable, Sendable {
		public let step: SolveStep
		public let children: [SolveStep]

		public var id: String { step.id }
	}

	public let groups: [Group]
	public let steps: [SolveStep]
	public let executionTime: Double
	public let recognitionTime: Double
	public let turnCount: Int
	public let ollCase: String?
	public let pllCase: String?

	public init(steps allSteps: [SolveStep]) {
		let children = Dictionary(grouping: allSteps.filter { $0.parentName != nil }) { $0.parentName }
		groups = allSteps.filter { $0.parentName == nil }.map { step in
			Group(step: step, children: children[step.name] ?? [])
		}
		steps = groups.flatMap { $0.children.isEmpty ? [$0.step] : $0.children }
		executionTime = steps.reduce(0) { $0 + ($1.totalTime ?? 0) }
		recognitionTime = steps.reduce(0) { $0 + ($1.recognitionTime ?? 0) }
		turnCount = steps.reduce(0) { $0 + $1.turnCount }
		ollCase = allSteps.compactMap(\.ollCase).last
		pllCase = allSteps.compactMap(\.pllCase).last
	}

	public var turnsPerSecond: Double? {
		Self.turnsPerSecond(turns: turnCount, time: executionTime)
	}

	public func shareOfRecognition(_ step: SolveStep) -> Double {
		recognitionTime > 0 ? (step.recognitionTime ?? 0) / recognitionTime : 0
	}

	public func shareOfTotal(_ time: Double?) -> Double {
		let total = executionTime + recognitionTime
		return total > 0 ? (time ?? 0) / total : 0
	}

	public static func turnsPerSecond(turns: Int, time: Double, decimals: Int = 1) -> Double? {
		guard time > 0 else { return nil }
		let scale = pow(10, Double(decimals))
		return (Double(turns) / time * scale).rounded(.down) / scale
	}

	public static func recognitionPercent(_ step: SolveStep, solveTime: Double) -> Double? {
		guard solveTime > 0 else { return nil }
		return ((step.recognitionTime ?? 0) / solveTime * 10_000).rounded(.down) / 100
	}

	public static func title(for stepName: String) -> String {
		titles[stepName] ?? stepName
	}

	private static let titles = [
		"full": "Full solution",
		"inspection": "Inspection",
		"cross": "Cross",
		"f2l": "F2L",
		"oll": "OLL",
		"pll": "PLL",
		"f2l_1": "Slot 1",
		"f2l_2": "Slot 2",
		"f2l_3": "Slot 3",
		"f2l_4": "Slot 4",
	]
}
