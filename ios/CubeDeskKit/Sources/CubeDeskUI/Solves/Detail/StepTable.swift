import CubeDeskCore
import CubeDeskData
import SwiftUI
import UIKit

struct StepTable: View {
	private struct Row: Identifiable {
		let step: SolveStep
		let isChild: Bool
		let isParent: Bool

		var id: String { step.id }
	}

	let breakdown: SolveStepBreakdown
	let decimals: Int
	let font: TimerFont
	let show: (SolveStep) -> Void
	@Environment(\.dynamicTypeSize) private var typeSize
	@State private var openID: String?

	var body: some View {
		VStack(spacing: 0) {
			if !typeSize.isAccessibilitySize {
				columns("Step", ["Time", "Look", "Turns", "TPS"], isHeading: true)
					.font(.caption)
					.foregroundStyle(Palette.tertiaryText)
					.accessibilityHidden(true)
			}
			ForEach(rows) { row in
				Button {
					withAnimation(Motion.snappy) { openID = openID == row.id ? nil : row.id }
					show(row.step)
				} label: {
					label(row)
				}
				.buttonStyle(.plain)
				if openID == row.id, let turns = row.step.turns, !turns.isEmpty { moves(turns) }
				if row.id != rows.last?.id { Divider().overlay(Palette.line) }
			}
		}
	}

	private var rows: [Row] {
		breakdown.groups.flatMap { group in
			[Row(step: group.step, isChild: false, isParent: !group.children.isEmpty)]
				+ group.children.map { Row(step: $0, isChild: true, isParent: false) }
		}
	}

	@ViewBuilder private func label(_ row: Row) -> some View {
		let step = row.step
		let values = [
			TimeFormat.string(step.totalTime ?? 0, decimals: decimals),
			row.isParent ? "" : TimeFormat.string(step.recognitionTime ?? 0, decimals: decimals),
			CountText.number(step.turnCount),
			(step.turnsPerSecond ?? 0).formatted(.number.precision(.fractionLength(1))),
		]
		Group {
			if typeSize.isAccessibilitySize {
				VStack(alignment: .leading, spacing: Spacing.xs) {
					title(row)
					ForEach(Array(zip(["Time", "Look", "Turns", "TPS"], values)), id: \.0) { name, value in
						if !value.isEmpty {
							HStack {
								Text(name).foregroundStyle(Palette.secondaryText)
								Spacer()
								Text(value).monospacedDigit()
							}
						}
					}
				}
				.padding(.vertical, Spacing.m)
			} else {
				columns(title(row), values)
			}
		}
		.foregroundStyle(row.isChild ? Palette.secondaryText : Palette.text)
		.contentShape(.rect)
		.accessibilityElement(children: .ignore)
		.accessibilityLabel(
			"\(SolveStepBreakdown.title(for: step.name)), \(values[0]) seconds, \(values[2]) turns, "
				+ "\(values[3]) turns per second"
		)
		.accessibilityHint("Shows the moves")
	}

	private func title(_ row: Row) -> some View {
		VStack(alignment: .leading, spacing: 1) {
			Text(SolveStepBreakdown.title(for: row.step.name))
				.font(row.isChild ? .subheadline : .subheadline.weight(.semibold))
			if let name = caseName(row.step) {
				Text(name).font(.caption).foregroundStyle(Palette.secondaryText)
			}
		}
		.padding(.leading, row.isChild ? Spacing.m : 0)
	}

	private func columns(_ title: String, _ values: [String], isHeading: Bool) -> some View {
		HStack(spacing: Spacing.xs) {
			Text(title).frame(maxWidth: .infinity, alignment: .leading)
			ForEach(values, id: \.self) { Text($0).frame(width: 58, alignment: .trailing) }
		}
		.padding(.vertical, Spacing.s)
	}

	private func columns(_ title: some View, _ values: [String]) -> some View {
		HStack(spacing: Spacing.xs) {
			title.frame(maxWidth: .infinity, alignment: .leading)
			ForEach(values.indices, id: \.self) { index in
				Text(values[index])
					.font(font.font(size: 14, relativeTo: .footnote))
					.frame(width: 58, alignment: .trailing)
			}
		}
		.lineLimit(1)
		.minimumScaleFactor(0.7)
		.frame(minHeight: ControlHeight.compact)
	}

	private func moves(_ turns: String) -> some View {
		HStack(alignment: .firstTextBaseline) {
			Text(turns)
				.font(.footnote.monospaced())
				.foregroundStyle(Palette.text)
				.frame(maxWidth: .infinity, alignment: .leading)
			CopyButton(text: turns, label: "Copy moves")
		}
		.padding(.leading, Spacing.m)
		.padding(.bottom, Spacing.s)
		.transition(.opacity)
	}

	private func caseName(_ step: SolveStep) -> String? {
		step.ollCase.flatMap(LastLayerCase.orientation) ?? step.pllCase.flatMap(LastLayerCase.permutation)
	}
}
