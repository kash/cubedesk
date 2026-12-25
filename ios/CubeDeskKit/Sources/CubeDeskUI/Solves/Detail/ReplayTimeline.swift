import CubeDeskCore
import CubeDeskData
import SwiftUI

struct ReplayTimeline: View {
	private static let tickHeight: CGFloat = 26
	private static let stepTop: CGFloat = 36

	let replay: SolveReplay
	let steps: [RecordedSolve.Step]
	let decimals: Int

	var body: some View {
		GeometryReader { proxy in
			Canvas { context, size in draw(in: &context, size: size) }
				.contentShape(.rect)
				.gesture(HorizontalPan { seek(to: $0.location.x / proxy.size.width) })
				.onTapGesture { seek(to: $0.x / proxy.size.width) }
		}
		.frame(height: steps.isEmpty ? Self.tickHeight : Self.stepTop + 26)
		.dynamicTypeSize(...DynamicTypeSize.xLarge)
		.sensoryFeedback(.selection, trigger: currentStep?.id)
		.accessibilityElement()
		.accessibilityLabel("Solve timeline")
		.accessibilityValue(
			[TimeFormat.duration(replay.position, decimals: 1), currentStep.map(\.name).map(SolveStepBreakdown.title)]
				.compactMap(\.self).joined(separator: ", ")
		)
		.accessibilityAdjustableAction { direction in
			replay.pause()
			replay.seek(to: replay.position + (direction == .increment ? 1 : -1))
		}
	}

	private var currentStep: RecordedSolve.Step? {
		steps.first { replay.position < $0.end } ?? steps.last
	}

	private func seek(to share: CGFloat) {
		replay.pause()
		replay.seek(to: share * replay.recording.duration)
	}

	private func draw(in context: inout GraphicsContext, size: CGSize) {
		let duration = max(replay.recording.duration, 0.001)
		let x = { (time: Double) in 1 + (size.width - 2) * time / duration }
		let position = replay.position

		var played = Path()
		var upcoming = Path()
		for time in replay.recording.times {
			let isPlayed = time <= position && position > 0
			let line = Path { path in
				path.move(to: CGPoint(x: x(time), y: 4))
				path.addLine(to: CGPoint(x: x(time), y: Self.tickHeight - 4))
			}
			if isPlayed { played.addPath(line) } else { upcoming.addPath(line) }
		}
		let tick = StrokeStyle(lineWidth: 2, lineCap: .round)
		context.stroke(upcoming, with: .color(Palette.tertiaryText), style: tick)
		context.stroke(played, with: .color(Palette.white), style: tick)

		let head = CGRect(x: min(max(x(position) - 1.5, 0), size.width - 3), y: 0, width: 3, height: Self.tickHeight)
		context.fill(Path(roundedRect: head, cornerRadius: 1.5), with: .color(Palette.white))

		for step in steps {
			let isCurrent = step.id == currentStep?.id
			let start = x(step.start) + 1.5
			let end = max(x(step.end) - 1.5, start + 2)
			let bar = CGRect(x: start, y: Self.stepTop, width: end - start, height: 4)
			context.fill(Path(roundedRect: bar, cornerRadius: 2), with: .color(Palette.pressed))
			let firstTurn = min(max(x(step.firstTurn), start), end - 2)
			let moves = CGRect(x: firstTurn, y: Self.stepTop, width: end - firstTurn, height: 4)
			context.fill(
				Path(roundedRect: moves, cornerRadius: 2),
				with: .color(isCurrent ? Palette.white : Palette.tertiaryText)
			)
			let label = context.resolve(
				Text(Self.label(step.name))
					.font(.caption2.weight(isCurrent ? .semibold : .regular))
					.foregroundStyle(isCurrent ? Palette.text : Palette.secondaryText)
			)
			let labelSize = label.measure(in: CGSize(width: 200, height: 100))
			if labelSize.width <= end - start + 2 {
				context.draw(label, at: CGPoint(x: (start + end) / 2, y: Self.stepTop + 8), anchor: .top)
			}
		}
	}

	private static func label(_ name: String) -> String {
		name.hasPrefix("f2l_") ? String(name.suffix(1)) : SolveStepBreakdown.title(for: name)
	}
}
