import SwiftUI

struct PhaseBar: View {
	let phase: SolvePhase
	let total: Double

	var body: some View {
		Canvas { context, size in
			let x = { (time: Double) in size.width * min(max(time / max(total, 0.001), 0), 1) }
			for leaf in phase.leaves where !leaf.isSkipped {
				let start = x(leaf.start) + 0.75
				let end = max(x(leaf.end) - 0.75, start + 4)
				let firstTurn = min(x(leaf.firstTurn), end - 2)
				let bar = CGRect(x: start, y: size.height / 2 - 2, width: end - start, height: 4)
				var clip = context
				clip.clip(to: Path(roundedRect: bar, cornerRadius: 2))
				clip.fill(Path(bar), with: .color(Palette.chart.opacity(0.32)))
				clip.fill(
					Path(CGRect(x: firstTurn, y: bar.minY, width: bar.maxX - firstTurn, height: bar.height)),
					with: .color(Palette.chart)
				)
			}
		}
		.accessibilityHidden(true)
	}
}
