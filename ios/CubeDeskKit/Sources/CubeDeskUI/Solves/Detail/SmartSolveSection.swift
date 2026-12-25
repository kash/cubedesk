import CubeDeskCore
import CubeDeskData
import SwiftUI

struct SmartSolveSection: View {
	let solve: Solve
	let details: SolveDetails
	let retry: () -> Void
	@Environment(AppModel.self) private var model
	@Environment(\.dynamicTypeSize) private var typeSize
	@State private var replay: SolveReplay?

	var body: some View {
		let breakdown = SolveStepBreakdown(steps: details.steps)
		let steps = replay?.recording.steps(breakdown) ?? []
		VStack(alignment: .leading, spacing: Spacing.xl) {
			if let replay {
				ReplayView(replay: replay, steps: steps, decimals: decimals, font: font)
			}
			figures(breakdown)
			if !details.steps.isEmpty {
				DetailSection("Steps") {
					StepTable(breakdown: breakdown, decimals: decimals, font: font) { step in
						guard let start = steps.first(where: { $0.id == step.id })?.start else { return }
						replay?.pause()
						replay?.seek(to: start)
					}
				}
			} else if hasSteps, details.shareURL == nil {
				missingSteps
			}
			if let solution = replay?.recording.solution {
				DetailSection(title: "Solution") {
					CopyButton(text: solution, label: "Copy solution")
				} content: {
					Text(solution)
						.font(.callout.monospaced())
						.foregroundStyle(Palette.text)
						.lineSpacing(6)
						.textSelection(.enabled)
						.fixedSize(horizontal: false, vertical: true)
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

	private var decimals: Int { model.settings.timerDecimalPoints }

	private var font: TimerFont { TimerFont(family: model.settings.device.timerFont) }

	private var hasSteps: Bool { solve.eventType.hasPrefix("333") }

	private func figures(_ breakdown: SolveStepBreakdown) -> some View {
		let turnCount = details.smartTurnCount ?? replay?.recording.turns.count ?? 0
		let speed = SolveStepBreakdown.turnsPerSecond(turns: turnCount, time: solve.rawTime)
		let layout = typeSize.isAccessibilitySize
			? AnyLayout(VStackLayout(alignment: .leading, spacing: Spacing.m))
			: AnyLayout(HStackLayout(alignment: .top, spacing: Spacing.m))
		return layout {
			Figure(label: "Turns", value: CountText.number(turnCount), font: font)
			Figure(label: "Turns per second", value: speed?.formatted(.number.precision(.fractionLength(1))) ?? "-", font: font)
			if !details.steps.isEmpty {
				Figure(label: "Looking", value: TimeFormat.duration(breakdown.recognitionTime, decimals: decimals), font: font)
			}
		}
	}

	@ViewBuilder private var missingSteps: some View {
		if model.account.isGuest {
			Text("Log in to see the time for each step of your smart cube solves.")
				.font(.subheadline)
				.foregroundStyle(Palette.secondaryText)
		} else {
			HStack {
				Text("The step breakdown needs a connection.")
					.font(.subheadline)
					.foregroundStyle(Palette.secondaryText)
				Spacer()
				Button("Try again", action: retry).buttonStyle(.quiet)
			}
		}
	}
}
