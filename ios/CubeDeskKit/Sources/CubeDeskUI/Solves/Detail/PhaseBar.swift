import SwiftUI

struct PhaseBar: View {
	let phase: SolvePhase
	let total: Double
	let replay: SolveReplay?

	var body: some View {
		Canvas { context, size in
			let x = { (time: Double) in size.width * min(max(time / max(total, 0.001), 0), 1) }
			let position = replay?.position ?? 0
			if position > 0 {
				let line = CGRect(x: min(x(position), size.width - 1), y: 0, width: 1, height: size.height)
				context.fill(Path(line), with: .color(Palette.white.opacity(0.3)))
			}
			for leaf in phase.leaves where !leaf.isSkipped {
				let start = x(leaf.start) + 0.75
				let end = max(x(leaf.end) - 0.75, start + 4)
				let firstTurn = min(x(leaf.firstTurn), end - 2)
				let bar = CGRect(x: start, y: size.height / 2 - 3, width: end - start, height: 6)
				var clip = context
				clip.clip(to: Path(roundedRect: bar, cornerRadius: 3))
				clip.fill(Path(bar), with: .color(Palette.white.opacity(0.28)))
				clip.fill(
					Path(CGRect(x: firstTurn, y: bar.minY, width: bar.maxX - firstTurn, height: bar.height)),
					with: .color(Palette.text)
				)
			}
		}
		.accessibilityHidden(true)
	}
}
