import CubeDeskCore
import SwiftUI

struct Reconstruction: View {
	let phases: [SolvePhase]
	let decimals: Int
	let font: TimerFont
	let show: (SolvePhase) -> Void
	@State private var openPhase: String?
	@State private var openPart: String?

	var body: some View {
		VStack(spacing: 0) {
			ForEach(phases) { phase in
				if phase.id != phases.first?.id { Hairline() }
				row(phase, isPart: false, isOpen: openPhase == phase.id) {
					openPhase = openPhase == phase.id ? nil : phase.id
					openPart = nil
				}
				if openPhase == phase.id {
					VStack(alignment: .leading, spacing: 0) {
						PhaseFacts(phase: phase, decimals: decimals, font: font)
						ForEach(phase.parts) { part in
							row(part, isPart: true, isOpen: openPart == part.id) {
								openPart = openPart == part.id ? nil : part.id
							}
							if openPart == part.id { PhaseFacts(phase: part, decimals: decimals, font: font).transition(.opacity) }
						}
					}
					.transition(.opacity)
				}
			}
		}
		.padding(.horizontal, Spacing.l)
		.panel()
		.clipShape(.rect(cornerRadius: Radius.card, style: .continuous))
	}

	private func row(_ phase: SolvePhase, isPart: Bool, isOpen: Bool, toggle: @escaping () -> Void) -> some View {
		Button {
			Haptics.shared.select()
			withAnimation(Motion.snappy, toggle)
			show(phase)
		} label: {
			PhaseRow(phase: phase, total: phases.last?.end ?? 0, decimals: decimals, isPart: isPart)
		}
		.buttonStyle(PressFadeStyle())
		.disabled(phase.isSkipped)
		.accessibilityAddTraits(isOpen ? .isSelected : [])
		.accessibilityHint(phase.isSkipped ? "" : "Shows the moves")
	}
}

private struct PhaseRow: View {
	let phase: SolvePhase
	let total: Double
	let decimals: Int
	let isPart: Bool
	@Environment(\.dynamicTypeSize) private var typeSize

	var body: some View {
		Group {
			if typeSize.isAccessibilitySize {
				VStack(alignment: .leading, spacing: 0) {
					HStack {
						title
						Spacer()
						time
					}
					PhaseBar(phase: phase, total: total).frame(height: 28)
				}
			} else {
				HStack(spacing: Spacing.m) {
					title.frame(width: 74, alignment: .leading)
					PhaseBar(phase: phase, total: total)
					time.frame(width: 52, alignment: .trailing)
				}
			}
		}
		.padding(.vertical, isPart ? 0 : Spacing.s)
		.frame(minHeight: isPart ? 44 : 52)
		.contentShape(.rect)
		.accessibilityElement(children: .combine)
	}

	private var title: some View {
		VStack(alignment: .leading, spacing: 1) {
			Text(phase.title)
				.font(.system(.subheadline, weight: .medium))
				.foregroundStyle(isPart ? Palette.secondaryText : Palette.text)
			if let caseName = phase.caseName {
				Text(caseName)
					.font(.system(.footnote))
					.foregroundStyle(Palette.secondaryText)
			}
		}
		.lineLimit(1)
		.minimumScaleFactor(0.8)
	}

	@ViewBuilder private var time: some View {
		if phase.isSkipped {
			Text("Skipped")
				.font(.system(.footnote))
				.foregroundStyle(Palette.secondaryText)
				.fixedSize()
		} else {
			Text(TimeFormat.string(phase.duration, decimals: decimals))
				.numerals(isPart ? 15 : 17, relativeTo: .body)
				.foregroundStyle(isPart ? Palette.secondaryText : Palette.text)
				.lineLimit(1)
				.minimumScaleFactor(0.6)
		}
	}
}

private struct PhaseFacts: View {
	let phase: SolvePhase
	let decimals: Int
	let font: TimerFont

	var body: some View {
		VStack(alignment: .leading, spacing: Spacing.m) {
			Text(summary)
				.font(.system(.footnote))
				.lineSpacing(2)
				.monospacedDigit()
				.foregroundStyle(Palette.secondaryText)
			if phase.parts.isEmpty, let moves = phase.step.turns, !moves.isEmpty {
				HStack(alignment: .top) {
					MovesText(moves: moves, font: font)
					CopyButton(text: moves, label: "Copy moves")
				}
			}
		}
		.padding(.bottom, Spacing.l)
	}

	private var summary: String {
		let looking = TimeFormat.string(phase.lookingTime, decimals: decimals)
		let turning = TimeFormat.string(phase.turningTime, decimals: decimals)
		let speed = phase.turnsPerSecond.formatted(.number.precision(.fractionLength(1)))
		return "\(looking) looking, \(turning) turning\n\(CountText.number(phase.step.turnCount)) turns, \(speed) per second"
	}
}
