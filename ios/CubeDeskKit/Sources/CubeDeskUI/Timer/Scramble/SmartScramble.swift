import CubeDeskCore
import CubeDeskPuzzles
import CubeDeskSmartCube
import SwiftUI

struct SmartScramble: View {
	private static let sizes: [CGFloat] = [1, 0.92, 0.84, 0.76, 0.68, 0.6, 0.52]

	let model: TimerModel
	@ScaledMetric(relativeTo: .title2) private var baseSize: CGFloat = 25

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
			case .undo(let turns): undo(turns)
			case .steps(let steps): moves(Self.text(steps))
			}
		}
	}

	private func moves(_ text: Text) -> some View {
		ScrambleFit(sizes: Self.sizes.map { min(baseSize, 44) * $0 }) { size in
			text
				.font(model.font.font(size: size))
				.lineSpacing(size * 0.28)
		}
		.multilineTextAlignment(.center)
		.allowsHitTesting(false)
		.accessibilityIdentifier("scramble")
	}

	private func undo(_ turns: [CubeTurn]) -> some View {
		VStack(spacing: Spacing.s) {
			Text("Undo")
				.font(.subheadline)
				.foregroundStyle(Palette.secondaryText)
			moves(Text(turns.map(\.notation).joined(separator: " ")).foregroundStyle(Palette.red))
		}
		.accessibilityElement(children: .combine)
	}

	private func message(_ text: String, _ color: Color) -> some View {
		Text(text)
			.font(.title3.weight(.medium))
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
			.buttonStyle(ResultButtonStyle(tint: Palette.text))
		}
	}

	private static func text(_ steps: [SmartScrambleProgress.Step]) -> Text {
		steps.enumerated().reduce(Text("")) { text, item in
			let color: Color = switch item.element.status {
			case .pending: Palette.text
			case .done: Palette.green
			case .halfDone: Palette.orange
			}
			let space = item.offset == 0 ? "" : " "
			return Text("\(text)\(Text(space + item.element.turn).foregroundStyle(color))")
		}
	}
}
