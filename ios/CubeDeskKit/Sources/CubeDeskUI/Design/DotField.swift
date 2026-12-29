import SwiftUI

public struct DotField: View {
	private struct Dot {
		let x: Double
		let y: Double
		let size: Double
		let light: Double
		let rise: Double
		let sway: Double
		let phase: Double
		let color: Color
	}

	private static let dots: [Dot] = {
		var random = SystemRandomNumberGenerator()
		let tints = [Palette.white, Palette.white, Palette.white] + Palette.series.prefix(3)
		return (0..<400).map { _ in
			let depth = pow(Double.random(in: 0...1, using: &random), 2.2)
			let side = pow(Double.random(in: 0...1, using: &random), 0.55) / 2
			return Dot(
				x: Bool.random(using: &random) ? 0.5 + side : 0.5 - side, y: .random(in: 0...1, using: &random),
				size: 1.6 + depth * 4, light: 1 - depth * 0.5,
				rise: 0.004 + depth * 0.012, sway: .random(in: 0.2...0.7, using: &random),
				phase: .random(in: 0...(2 * .pi), using: &random), color: tints.randomElement(using: &random) ?? Palette.white
			)
		}
	}()

	@Environment(\.accessibilityReduceMotion) private var reduceMotion

	public init() {}

	public var body: some View {
		TimelineView(.animation(minimumInterval: 1 / 30, paused: reduceMotion)) { timeline in
			Canvas { context, size in
				let time = reduceMotion ? 0 : timeline.date.timeIntervalSinceReferenceDate
				for dot in Self.dots {
					let travelled = dot.y - time * dot.rise
					let y = travelled - travelled.rounded(.down)
					let x = dot.x + sin(time * dot.sway + dot.phase) * 0.014
					let edge = Self.edge(x: x, y: y)
					if edge <= 0 { continue }
					let glow = 0.7 + 0.3 * sin(time * dot.sway * 2.4 + dot.phase)
					let rect = CGRect(
						x: x * size.width - dot.size / 2, y: y * size.height - dot.size / 2, width: dot.size, height: dot.size
					)
					context.fill(Path(ellipseIn: rect), with: .color(dot.color.opacity(edge * glow * dot.light)))
				}
			}
		}
		.ignoresSafeArea()
		.allowsHitTesting(false)
		.accessibilityHidden(true)
	}

	private static func edge(x: Double, y: Double) -> Double {
		let across = abs(x - 0.5) * 2
		let along = y < 0.44 ? (0.44 - y) / 0.44 : (y - 0.44) / 0.56
		let distance = pow(pow(across, 3) + pow(along, 3), 1 / 3)
		let amount = min(max((distance - 0.6) / 0.4, 0), 1)
		return amount * amount * (3 - 2 * amount)
	}
}
