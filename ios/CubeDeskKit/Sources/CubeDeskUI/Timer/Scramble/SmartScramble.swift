import CubeDeskCore
import CubeDeskSmartCube
import SwiftUI

struct SmartScramble: View {
	let model: TimerModel
	let columns: Int?

	private var tracker: SmartSolveTracker { model.cube.tracker }

	var body: some View {
		if tracker.isPuzzleMismatched {
			mismatch
		} else if model.cube.needsSolve {
			message("Solve your cube to see the scramble", Palette.secondaryText)
		} else {
			switch tracker.scrambleProgress {
			case .ready: message("Ready. Turn to start", Palette.green)
			case .solveCube: message("Too many wrong turns. Solve your cube to continue", Palette.red)
			case .undo(let turns): undo(turns.map(\.notation))
			case .steps(let steps): ScrambleGrid(tokens: Self.tokens(steps), preferredColumns: columns)
			}
		}
	}

	private func undo(_ turns: [String]) -> some View {
		VStack(alignment: .leading, spacing: Spacing.xs) {
			Text("Undo")
				.font(.system(.subheadline, weight: .semibold))
				.foregroundStyle(Palette.secondaryText)
			ScrambleGrid(
				tokens: turns.map { ScrambleToken(text: ScrambleToken.display($0), emphasis: .wrong) }, preferredColumns: columns
			)
		}
	}

	private func message(_ text: String, _ color: Color) -> some View {
		Text(text)
			.font(.system(.title3, weight: .semibold))
			.foregroundStyle(color)
			.frame(maxWidth: .infinity, alignment: .leading)
			.allowsHitTesting(false)
			.transition(.opacity)
	}

	private var mismatch: some View {
		let puzzle = EventType.builtIn(id: tracker.puzzle.eventType)?.name ?? ""
		return VStack(alignment: .leading, spacing: Spacing.m) {
			message("Your smart cube is a \(puzzle)", Palette.secondaryText)
			Button("Switch to \(puzzle)") {
				model.settings.update { $0.eventType = tracker.puzzle.eventType }
			}
			.buttonStyle(.secondary)
			.fixedSize()
		}
	}

	private static func tokens(_ steps: [SmartScrambleProgress.Step]) -> [ScrambleToken] {
		let next = steps.firstIndex { $0.status == .pending }
		let isHalfway = steps.contains { $0.status == .halfDone }
		return steps.enumerated().map { index, step in
			let emphasis: ScrambleToken.Emphasis = switch step.status {
			case .done: .done
			case .halfDone: .half
			case .pending: index == next && !isHalfway ? .next : .normal
			}
			return ScrambleToken(text: ScrambleToken.display(step.turn), emphasis: emphasis)
		}
	}
}
