import CubeDeskCore
import SwiftUI

struct ReplayView: View {
	let replay: SolveReplay
	let phases: [SolvePhase]
	let decimals: Int
	@Environment(\.verticalSizeClass) private var verticalSizeClass
	@AppStorage("timerShowsFlatScramble") private var showsFlat = false
	@State private var lastTranslation = CGSize.zero

	var body: some View {
		VStack(spacing: Spacing.l) {
			cube
				.frame(height: verticalSizeClass == .compact ? 140 : 230)
			HStack(spacing: Spacing.m) {
				ReplayClock(replay: replay, phases: phases, decimals: decimals)
				Spacer(minLength: 0)
				playButton
			}
			ReplayTimeline(replay: replay, phases: phases)
		}
		.padding(Spacing.l)
		.panel()
		.onDisappear { replay.pause() }
	}

	private var cube: some View {
		ZStack {
			if showsFlat {
				ScrambleDrawingView(
					scramble: replay.recording.moves(after: replay.shownTurns), scrambleTypeID: replay.recording.eventType
				)
				.transition(.opacity)
			} else {
				Group {
					if let stage = replay.stage {
						CubeView(stage: stage, isInteractive: false)
					} else {
						CubeFaces(colors: replay.initialColors, size: replay.recording.size, orbit: replay.orbit)
							.accessibilityLabel("Scrambled cube")
					}
				}
				.contentShape(.rect)
				.gesture(orbit)
				.transition(.opacity)
			}
		}
		.frame(maxWidth: .infinity)
		.contentShape(.rect)
		.onTapGesture {
			Haptics.shared.select()
			withAnimation(Motion.snappy) { showsFlat.toggle() }
		}
		.accessibilityAddTraits(.isButton)
		.overlay(alignment: .bottomTrailing) {
			if !showsFlat { CubeResetButton(orbit: replay.orbit) }
		}
		.accessibilityHint(showsFlat ? "Shows the cube" : "Shows all sides")
	}

	private var playButton: some View {
		Button {
			Haptics.shared.select()
			replay.toggle()
		} label: {
			Image(systemName: replay.isPlaying ? "pause.fill" : "play.fill")
				.font(.system(size: 16, weight: .medium))
				.foregroundStyle(Palette.onAccent)
				.contentTransition(.symbolEffect(.replace))
				.frame(width: ControlHeight.compact, height: ControlHeight.compact)
				.background(Palette.white, in: .rect(cornerRadius: Radius.control, style: .continuous))
		}
		.buttonStyle(PressFadeStyle())
		.accessibilityLabel(replay.isPlaying ? "Pause" : "Play solve")
	}

	private var orbit: HorizontalPan {
		HorizontalPan {
			lastTranslation = .zero
			replay.orbit.begin()
		} onChange: { pan in
			replay.orbit.drag(by: pan.translation - lastTranslation)
			lastTranslation = pan.translation
		} onEnd: { pan in
			replay.orbit.end(velocity: pan.velocity)
		}
	}
}

private struct ReplayClock: View {
	let replay: SolveReplay
	let phases: [SolvePhase]
	let decimals: Int

	var body: some View {
		VStack(alignment: .leading, spacing: 0) {
			Text(TimeFormat.string(replay.position, decimals: decimals))
				.numerals(28)
				.foregroundStyle(Palette.text)
			Text(caption)
				.font(.system(.footnote))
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
		return "\(replay.shownTurns) of \(replay.recording.turns.count) turns"
	}
}
