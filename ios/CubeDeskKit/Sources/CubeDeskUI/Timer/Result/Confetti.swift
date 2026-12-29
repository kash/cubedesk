import SwiftUI

struct Confetti: View {
	let solveID: String?
	@Environment(\.accessibilityReduceMotion) private var reduceMotion
	@State private var burst: Burst?

	var body: some View {
		Color.clear
			.overlay {
				if let burst {
					TimelineView(.animation) { frame in
						Canvas(rendersAsynchronously: true) { context, size in
							let elapsed = frame.date.timeIntervalSince(burst.start)
							for piece in burst.pieces {
								piece.draw(in: context, size: size, elapsed: elapsed)
							}
						}
					}
					.transition(.identity)
					.task(id: burst.start) {
						try? await Task.sleep(for: .seconds(Burst.duration))
						if !Task.isCancelled { self.burst = nil }
					}
				}
			}
			.allowsHitTesting(false)
			.accessibilityHidden(true)
			.onChange(of: solveID) {
				burst = solveID != nil && !reduceMotion ? Burst() : nil
			}
			.onChange(of: reduceMotion) { burst = nil }
			.onDisappear { burst = nil }
	}
}

private struct Burst {
	static let duration = 2.5
	let start = Date.now
	let pieces = (0..<96).map { Piece(fromLeft: $0.isMultiple(of: 2)) }
}

private struct Piece {
	private static let colors = [Palette.white, Palette.green, Palette.red, Palette.blue, Palette.orange, Palette.yellow]

	let fromLeft: Bool
	let reach: Double
	let lift: Double
	let color: Color
	let length = Double.random(in: 5...10)
	let width = Double.random(in: 3...5)
	let drag = Double.random(in: 4.5...6.6)
	let fall = Double.random(in: 0.7...1.25)
	let drift = Double.random(in: -16...16)
	let phase = Double.random(in: 0...(2 * .pi))
	let flutter = Double.random(in: 4...7)
	let spin = Double.random(in: -4...4)
	let delay = Double.random(in: 0...0.065)
	let lifetime = Double.random(in: 1.55...2.4)

	init(fromLeft: Bool) {
		self.fromLeft = fromLeft
		let angle = Double.random(in: 0.08...1.36)
		let distance = Double.random(in: 0.39...0.91)
		reach = sin(angle) * distance
		lift = cos(angle) * distance
		color = Self.colors.randomElement() ?? Palette.white
	}

	func draw(in context: GraphicsContext, size: CGSize, elapsed: TimeInterval) {
		let t = elapsed - delay
		guard t > 0, t < lifetime else { return }

		let travel = 1 - exp(-drag * t)
		let wave = phase + flutter * t
		let sway = sin(wave) * 14 * travel + drift * t
		let x = size.width * (fromLeft ? reach * travel : 1 - reach * travel) + sway
		let sink = max(130, min(210, size.height * 0.24)) * fall
		let y = size.height * (0.68 - lift * travel) + sink * t + 5 * cos(wave) * travel

		let turn = abs(cos(wave * 1.55 + 3 * travel))
		let thickness = 0.5 + width * turn
		let strip = CGRect(x: -length / 2, y: -thickness / 2, width: length, height: thickness)
		var paper = context
		paper.translateBy(x: x, y: y)
		paper.rotate(by: .radians(phase + spin * (t + 0.7 * travel) + sin(wave) * 0.5))
		paper.opacity = min(1, (lifetime - t) / 0.8) * (0.55 + 0.4 * turn)
		paper.fill(Path(strip), with: .color(color))
	}
}
