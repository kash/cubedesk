import CubeDeskCore
import SwiftUI

struct ReplayView: View {
	let replay: SolveReplay
	let phases: [SolvePhase]
	let decimals: Int
	@Environment(\.verticalSizeClass) private var verticalSizeClass
	@State private var lastTranslation = CGSize.zero

	var body: some View {
		VStack(spacing: Spacing.l) {
			CubeView(stage: replay.stage, isInteractive: false)
				.frame(height: verticalSizeClass == .compact ? 200 : 290)
				.gesture(orbit)
			HStack {
				ReplayClock(replay: replay, phases: phases, decimals: decimals)
				Spacer(minLength: Spacing.m)
				playButton
			}
			ReplayTimeline(replay: replay, phases: phases)
		}
		.onDisappear { replay.pause() }
	}

	private var playButton: some View {
		Button {
			Haptics.shared.select()
			replay.toggle()
		} label: {
			Image(systemName: replay.isPlaying ? "pause.fill" : "play.fill")
				.font(.system(size: 22, weight: .semibold))
				.foregroundStyle(Palette.onAccent)
				.contentTransition(.symbolEffect(.replace))
				.frame(width: 60, height: 60)
				.background(Palette.white, in: .circle)
		}
		.buttonStyle(PressFadeStyle())
		.accessibilityLabel(replay.isPlaying ? "Pause" : "Play solve")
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
	let phases: [SolvePhase]
	let decimals: Int

	var body: some View {
		VStack(alignment: .leading, spacing: -2) {
			Text(TimeFormat.string(replay.position, decimals: decimals))
				.numerals(52, relativeTo: .largeTitle)
				.foregroundStyle(Palette.text)
			Text(caption)
				.font(.system(.subheadline, weight: .medium))
				.foregroundStyle(Palette.secondaryText)
		}
		.lineLimit(1)
		.dynamicTypeSize(...DynamicTypeSize.accessibility1)
		.accessibilityElement(children: .combine)
	}

	private var caption: String {
		if replay.position >= replay.recording.duration { return "Solved" }
		if let phase = phases.first(where: { replay.position < $0.end }) {
			guard let part = phase.parts.first(where: { replay.position < $0.end }) else { return phase.title }
			return "\(phase.title), \(part.title.lowercased())"
		}
		return "\(replay.recording.turnCount(at: replay.position)) of \(replay.recording.turns.count) turns"
	}
}
