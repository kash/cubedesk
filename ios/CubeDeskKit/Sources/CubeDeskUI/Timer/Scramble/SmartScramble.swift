import CubeDeskCore
import CubeDeskSmartCube
import SwiftUI

struct SmartScramble: View {
	let model: TimerModel
	let largest: CGFloat

	private var tracker: SmartSolveTracker { model.cube.tracker }

	var body: some View {
		if tracker.isPuzzleMismatched {
			mismatch
		} else if model.cube.needsSolve {
			message("Solve your cube to see the scramble", Palette.secondaryText)
		} else {
			switch tracker.scrambleProgress {
			case .ready: message("Ready to start", Palette.green)
			case .solveCube: message("Too many wrong turns. Solve your cube to continue", Palette.red)
			case .undo(let turns): undo(turns.map(\.notation))
			case .steps(let steps):
				lines(Self.tokens(steps))
					.accessibilityElement(children: .ignore)
					.accessibilityLabel("Scramble, \(Self.speech(steps))")
					.accessibilityIdentifier("scramble")
			}
		}
	}

	private func lines(_ tokens: [ScrambleToken]) -> some View {
		ScrambleLines(tokens: tokens, typeID: model.scramble.typeID, font: model.font, largest: largest)
	}

	private func undo(_ turns: [String]) -> some View {
		VStack(spacing: Spacing.s) {
			Text("Undo")
				.font(.system(.subheadline, weight: .medium))
				.foregroundStyle(Palette.secondaryText)
			lines(turns.map { ScrambleToken(text: $0, emphasis: .wrong) })
		}
		.accessibilityElement(children: .ignore)
		.accessibilityLabel("Undo \(ScrambleToken.speech(turns.joined(separator: " ")))")
	}

	private func message(_ text: String, _ color: Color) -> some View {
		Text(text)
			.font(.system(.body, weight: .medium))
			.foregroundStyle(color)
			.multilineTextAlignment(.center)
			.allowsHitTesting(false)
			.transition(.opacity)
	}

	private var mismatch: some View {
		let puzzle = EventType.builtIn(id: tracker.puzzle.eventType)?.name ?? ""
		return VStack(spacing: Spacing.xs) {
			message("Your smart cube is a \(puzzle)", Palette.secondaryText)
			Button("Switch to \(puzzle)") {
				model.settings.update { $0.eventType = tracker.puzzle.eventType }
			}
			.buttonStyle(.outline)
		}
	}

	private static func speech(_ steps: [SmartScrambleProgress.Step]) -> String {
		ScrambleToken.speech(steps.filter { $0.status != .done }.map(\.turn).joined(separator: " "))
	}

	private static func tokens(_ steps: [SmartScrambleProgress.Step]) -> [ScrambleToken] {
		steps.map { step in
			let emphasis: ScrambleToken.Emphasis = switch step.status {
			case .pending: .normal
			case .done: .done
			case .halfDone: .half
			}
			return ScrambleToken(text: step.turn, emphasis: emphasis)
		}
	}
}
