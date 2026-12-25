import CubeDeskCore
import CubeDeskData
import SwiftUI

struct SmartSolveSection: View {
	let solve: Solve
	let details: SolveDetails
	let decimals: Int
	let showReplay: () -> Void
	let retry: () -> Void
	@Environment(AppModel.self) private var model
	@State private var replay: SolveReplay?

	var body: some View {
		let phases = SolvePhase.phases(
			SolveStepBreakdown(steps: details.steps), turnTimes: replay?.recording.times ?? []
		)
		VStack(alignment: .leading, spacing: Spacing.xxl) {
			if let replay {
				ReplayView(replay: replay, phases: phases, decimals: decimals)
			}
			DetailSection("Reconstruction") {
				Text(summary(phases))
					.font(.system(.subheadline, weight: .medium))
					.monospacedDigit()
					.foregroundStyle(Palette.secondaryText)
				if !phases.isEmpty {
					Reconstruction(phases: phases, replay: replay, decimals: decimals) { phase in
						replay?.pause()
						replay?.seek(to: phase.start)
						showReplay()
					}
				} else if hasSteps, details.shareURL == nil {
					missingSteps
				}
			}
			if let solution = replay?.recording.solution {
				DetailSection(title: "Solution") {
					CopyButton(text: solution, label: "Copy solution")
				} content: {
					MovesGrid(moves: solution, fontSize: 20)
				}
			}
		}
		.task(id: details.smartTurns) {
			guard let turns = details.smartTurns, let recording = RecordedSolve(
				eventType: solve.eventType, encodedTurns: turns
			) else { return }
			replay = SolveReplay(recording)
		}
	}

	private var hasSteps: Bool { solve.eventType.hasPrefix("333") }

	private func summary(_ phases: [SolvePhase]) -> String {
		let turnCount = details.smartTurnCount ?? replay?.recording.turns.count ?? 0
		var text = "\(CountText.number(turnCount)) turns"
		if let speed = SolveStepBreakdown.turnsPerSecond(turns: turnCount, time: solve.rawTime) {
			text += ", \(speed.formatted(.number.precision(.fractionLength(1)))) per second"
		}
		guard !phases.isEmpty else { return text }
		let looking = TimeFormat.string(phases.reduce(0) { $0 + $1.lookingTime }, decimals: decimals)
		let turning = TimeFormat.string(phases.reduce(0) { $0 + $1.turningTime }, decimals: decimals)
		return "\(looking) looking, \(turning) turning\n\(text)"
	}

	@ViewBuilder private var missingSteps: some View {
		if model.account.isGuest {
			Text("Log in to see the time for each step of your smart cube solves.")
				.font(.system(.subheadline, weight: .medium))
				.foregroundStyle(Palette.secondaryText)
		} else {
			VStack(alignment: .leading, spacing: Spacing.m) {
				Text("The time for each step needs a connection.")
					.font(.system(.subheadline, weight: .medium))
					.foregroundStyle(Palette.secondaryText)
				Button("Try again", action: retry)
					.buttonStyle(.secondary)
					.fixedSize()
			}
		}
	}
}
