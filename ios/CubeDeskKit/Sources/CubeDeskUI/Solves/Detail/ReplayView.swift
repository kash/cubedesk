import CubeDeskCore
import CubeDeskData
import SwiftUI

struct ReplayView: View {
	let replay: SolveReplay
	let steps: [RecordedSolve.Step]
	let decimals: Int
	let font: TimerFont
	@Environment(\.verticalSizeClass) private var verticalSizeClass
	@State private var lastTranslation = CGSize.zero

	var body: some View {
		VStack(spacing: Spacing.l) {
			CubeView(stage: replay.stage, isInteractive: false)
				.frame(height: verticalSizeClass == .compact ? 170 : 250)
				.gesture(orbit)
			HStack(spacing: Spacing.l) {
				Button {
					replay.toggle()
				} label: {
					Image(systemName: replay.isPlaying ? "pause.fill" : "play.fill")
						.font(.system(size: 20, weight: .semibold))
						.foregroundStyle(Palette.onAccent)
						.contentTransition(.symbolEffect(.replace))
						.frame(width: 52, height: 52)
						.background(Palette.white, in: .circle)
				}
				.buttonStyle(.plain)
				.accessibilityLabel(replay.isPlaying ? "Pause" : "Play solve")
				ReplayClock(replay: replay, steps: steps, decimals: decimals, font: font)
				Spacer(minLength: 0)
			}
			ReplayTimeline(replay: replay, steps: steps, decimals: decimals)
		}
		.onDisappear { replay.pause() }
	}

	private var orbit: HorizontalPan {
		HorizontalPan {
			lastTranslation = .zero
			replay.stage.beginOrbit()
		} onChange: { pan in
			replay.stage.orbit(by: pan.translation - lastTranslation)
			lastTranslation = pan.translation
		} onEnd: { pan in
			replay.stage.endOrbit(velocity: pan.velocity)
		}
	}
}

private struct ReplayClock: View {
	let replay: SolveReplay
	let steps: [RecordedSolve.Step]
	let decimals: Int
	let font: TimerFont

	var body: some View {
		VStack(alignment: .leading, spacing: 2) {
			Text(TimeFormat.string(replay.position, decimals: decimals))
				.font(font.font(size: 22, weight: .medium, relativeTo: .title2))
				.foregroundStyle(Palette.text)
			Text(caption)
				.font(.footnote)
				.foregroundStyle(Palette.secondaryText)
		}
		.lineLimit(1)
		.accessibilityElement(children: .combine)
	}

	private var caption: String {
		if replay.position == 0 { return "Replay" }
		guard let step = steps.first(where: { replay.position < $0.end }) else {
			return steps.isEmpty ? "\(replay.recording.turnCount(at: replay.position)) turns" : "Solved"
		}
		return SolveStepBreakdown.title(for: step.name)
	}
}
