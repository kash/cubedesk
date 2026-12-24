import SwiftUI

struct SolvedWave: View {
	let start: Date
	let origin: UnitPoint
	@Environment(\.accessibilityReduceMotion) private var reduceMotion
	@State private var isResting = false

	private static let travel = 1.9
	private static let settled = 6.0

	var body: some View {
		TimelineView(.animation(paused: isResting || reduceMotion)) { timeline in
			let elapsed = reduceMotion || isResting ? Self.settled : timeline.date.timeIntervalSince(start)
			GeometryReader { proxy in
				let reach = proxy.size.height * 0.95
				ZStack {
					colors(at: elapsed)
						.mask { aura(reach: reach) }
						.opacity(Self.auraPresence(at: elapsed))
					if elapsed < Self.travel {
						let progress = elapsed / Self.travel
						colors(at: elapsed)
							.mask { ripple(at: progress, reach: reach) }
							.opacity(0.95 * pow(1 - progress, 1.3))
					}
				}
			}
		}
		.task {
			try? await Task.sleep(for: .seconds(Self.settled))
			isResting = true
		}
		.accessibilityHidden(true)
	}

	private func ripple(at progress: Double, reach: CGFloat) -> some View {
		let front = 0.1 + Self.easeOut(progress) * 0.9
		let band = 0.10 + 0.2 * progress
		return RadialGradient(
			stops: [
				.init(color: .clear, location: max(front - band * 1.7, 0)),
				.init(color: .white.opacity(0.2), location: max(front - band * 0.75, 0.001)),
				.init(color: .white, location: max(front - band * 0.18, 0.002)),
				.init(color: .clear, location: front + 0.012),
			],
			center: origin,
			startRadius: 0,
			endRadius: reach
		)
	}

	private func aura(reach: CGFloat) -> some View {
		RadialGradient(
			stops: [
				.init(color: .white, location: 0),
				.init(color: .white.opacity(0.62), location: 0.32),
				.init(color: .white.opacity(0.2), location: 0.62),
				.init(color: .clear, location: 1),
			],
			center: origin,
			startRadius: 0,
			endRadius: reach * 0.62
		)
	}

	private func colors(at time: Double) -> some View {
		let sway = Float(sin(time * 0.9)) * 0.09
		let swell = Float(cos(time * 0.7)) * 0.05
		let middle = Float(origin.y)
		return MeshGradient(
			width: 3,
			height: 5,
			points: [
				SIMD2(0, 0), SIMD2(0.5 + sway, 0), SIMD2(1, 0),
				SIMD2(0, middle * 0.55 + swell), SIMD2(0.5 - sway, middle * 0.5), SIMD2(1, middle * 0.5 - swell),
				SIMD2(0, middle + swell), SIMD2(0.5, middle), SIMD2(1, middle - swell),
				SIMD2(0, middle * 1.6 - swell), SIMD2(0.5 + sway, middle * 1.55), SIMD2(1, middle * 1.6 + swell),
				SIMD2(0, 1), SIMD2(0.5 - sway, 1), SIMD2(1, 1),
			],
			colors: [
				Palette.green, Palette.green, Palette.yellow,
				Palette.blue, Palette.green, Palette.orange,
				Palette.blue, Palette.white, Palette.orange,
				Palette.blue, Palette.blue, Palette.red,
				Palette.blue, Palette.red, Palette.red,
			],
			smoothsColors: true
		)
	}

	private static func auraPresence(at time: Double) -> Double {
		let rise = min(max(time / 0.5, 0), 1)
		let fall = easeOut(min(max((time - 0.6) / 4, 0), 1))
		return rise * (0.42 - 0.31 * fall)
	}

	private static func easeOut(_ progress: Double) -> Double {
		1 - pow(1 - progress, 2.4)
	}
}
