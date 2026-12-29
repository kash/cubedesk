import CubeDeskCore
import SwiftUI

struct ReplayTimeline: View {
	private static let tickHeight: CGFloat = 14
	private static let barTop: CGFloat = 24
	private static let barHeight: CGFloat = 4
	private static let labelHeight: CGFloat = 26

	let replay: SolveReplay
	let phases: [SolvePhase]
	@State private var touchedTurn = 0

	var body: some View {
		GeometryReader { proxy in
			Canvas { context, size in draw(in: &context, size: size) }
				.contentShape(.rect)
				.gesture(HorizontalPan { seek(to: $0.location.x / proxy.size.width) })
				.onTapGesture { seek(to: $0.x / proxy.size.width) }
		}
		.frame(height: Self.barTop + (phases.isEmpty ? 12 : Self.barHeight + Self.labelHeight))
		.dynamicTypeSize(...DynamicTypeSize.xLarge)
		.sensoryFeedback(.selection, trigger: touchedTurn)
		.accessibilityElement()
		.accessibilityLabel("Solve timeline")
		.accessibilityValue(
			[TimeFormat.duration(replay.position, decimals: 1), currentPhase?.title].compactMap(\.self).joined(separator: ", ")
		)
		.accessibilityAdjustableAction { direction in
			replay.pause()
			replay.seek(to: replay.position + (direction == .increment ? 1 : -1))
		}
	}

	private var currentPhase: SolvePhase? {
		phases.first { replay.position < $0.end } ?? phases.last
	}

	private func seek(to share: CGFloat) {
		replay.pause()
		replay.seek(to: share * replay.recording.duration)
		touchedTurn = replay.recording.turnCount(at: replay.position)
	}

	private func draw(in context: inout GraphicsContext, size: CGSize) {
		let duration = max(replay.recording.duration, 0.001)
		let x = { (time: Double) in size.width * min(time / duration, 1) }
		let position = replay.position
		let current = currentPhase?.id

		var spans = [(start: 0.0, end: duration, isCurrent: true)]
		if !phases.isEmpty {
			spans = phases.flatMap { phase in
				phase.leaves.filter { !$0.isSkipped }.map { ($0.start, $0.end, phase.id == current) }
			}
		}
		let playedWidth = x(position)
		for span in spans {
			let bar = CGRect(
				x: x(span.start) + 1, y: Self.barTop, width: max(x(span.end) - x(span.start) - 2, 2), height: Self.barHeight
			)
			var clip = context
			clip.clip(to: Path(roundedRect: bar, cornerRadius: Self.barHeight / 2))
			clip.fill(Path(bar), with: .color(Palette.chart.opacity(span.isCurrent ? 0.45 : 0.25)))
			let played = CGRect(x: bar.minX, y: bar.minY, width: max(playedWidth - bar.minX, 0), height: bar.height)
			clip.fill(Path(played), with: .color(Palette.chart))
		}

		var played = Path()
		var upcoming = Path()
		for time in replay.recording.times {
			let tick = CGRect(x: min(max(x(time) - 0.75, 1), size.width - 2.5), y: 0, width: 1.5, height: Self.tickHeight)
			if time <= position, position > 0 { played.addRect(tick) } else { upcoming.addRect(tick) }
		}
		context.fill(upcoming, with: .color(Palette.white.opacity(0.26)))
		context.fill(played, with: .color(Palette.white))

		let knob = CGRect(
			x: min(max(x(position) - 6, 0), size.width - 12), y: Self.barTop + Self.barHeight / 2 - 6, width: 12, height: 12
		)
		context.fill(Path(ellipseIn: knob.insetBy(dx: -2, dy: -2)), with: .color(Palette.card))
		context.fill(Path(ellipseIn: knob), with: .color(Palette.white))

		var free: CGFloat = 0
		for phase in phases where !phase.isSkipped {
			let label = context.resolve(
				Text(phase.title)
					.font(.system(.caption, weight: .medium))
					.foregroundStyle(phase.id == current ? Palette.text : Palette.secondaryText)
			)
			let width = label.measure(in: size).width
			let left = min(max(x(phase.start) + 1, free), size.width - width)
			if left < free { continue }
			context.draw(label, at: CGPoint(x: left, y: size.height), anchor: .bottomLeading)
			free = left + width + 8
		}
	}
}
