import CubeDeskCore
import SwiftUI

struct ReplayTimeline: View {
	private static let barHeight: CGFloat = 52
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
		.frame(height: Self.barHeight + (phases.isEmpty ? 0 : Self.labelHeight))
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
		for span in spans {
			let bar = CGRect(
				x: x(span.start) + 1, y: 0, width: max(x(span.end) - x(span.start) - 2, 2), height: Self.barHeight
			)
			context.fill(
				Path(roundedRect: bar, cornerRadius: min(8, bar.width / 2), style: .continuous),
				with: .color(Palette.white.opacity(span.isCurrent ? 0.17 : 0.09))
			)
		}

		var played = Path()
		var upcoming = Path()
		var span = 0
		for time in replay.recording.times {
			while span < spans.count - 1, time > spans[span].end { span += 1 }
			let left = x(spans[span].start) + 4
			let right = max(x(spans[span].end) - 6, left)
			let tick = CGRect(x: min(max(x(time) - 1, left), right), y: (Self.barHeight - 22) / 2, width: 2, height: 22)
			if time <= position, position > 0 { played.addRect(tick) } else { upcoming.addRect(tick) }
		}
		context.fill(upcoming, with: .color(Palette.white.opacity(0.34)))
		context.fill(played, with: .color(Palette.white))

		let head = CGRect(x: min(max(x(position) - 1.5, 0), size.width - 3), y: 0, width: 3, height: Self.barHeight)
		context.fill(Path(roundedRect: head.insetBy(dx: -2, dy: 0), cornerRadius: 3), with: .color(Palette.canvas))
		context.fill(Path(roundedRect: head, cornerRadius: 1.5), with: .color(Palette.white))

		var free: CGFloat = 0
		for phase in phases where !phase.isSkipped {
			let label = context.resolve(
				Text(phase.title)
					.font(.system(.footnote, weight: .medium))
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
