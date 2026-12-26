import CubeDeskCore
import CubeDeskData

struct SolvePhase: Identifiable, Sendable {
	let step: SolveStep
	let start: Double
	let firstTurn: Double
	let end: Double
	let parts: [SolvePhase]

	var id: String { step.id }
	var title: String { SolveStepBreakdown.title(for: step.name) }
	var isSkipped: Bool { step.turnCount == 0 }
	var duration: Double { end - start }
	var leaves: [SolvePhase] { parts.isEmpty ? [self] : parts }
	var lookingTime: Double { leaves.reduce(0) { $0 + $1.firstTurn - $1.start } }
	var turningTime: Double { duration - lookingTime }

	var caseName: String? {
		step.ollCase.flatMap(LastLayerCase.orientation) ?? step.pllCase.flatMap(LastLayerCase.permutation)
	}

	var turnsPerSecond: Double {
		SolveStepBreakdown.turnsPerSecond(turns: step.turnCount, time: duration) ?? 0
	}

	static func phases(_ breakdown: SolveStepBreakdown, turnTimes times: [Double]) -> [SolvePhase] {
		let isTimed = breakdown.turnCount == times.count
		var turn = 0
		var time = 0.0

		func phase(_ step: SolveStep) -> SolvePhase {
			let start = time
			var firstTurn = start + min(step.recognitionTime ?? 0, step.totalTime ?? 0)
			time = start + (step.totalTime ?? 0)
			if isTimed, step.turnCount > 0 {
				firstTurn = times[turn]
				turn += step.turnCount
				time = times[turn - 1]
			}
			return SolvePhase(step: step, start: start, firstTurn: firstTurn, end: time, parts: [])
		}

		return breakdown.groups.map { group in
			if group.children.isEmpty { return phase(group.step) }
			let parts = group.children.map(phase)
			return SolvePhase(
				step: group.step, start: parts[0].start, firstTurn: parts[0].firstTurn, end: time, parts: parts
			)
		}
	}
}
