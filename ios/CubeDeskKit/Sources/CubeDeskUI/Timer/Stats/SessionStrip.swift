import CubeDeskCore
import SwiftUI

struct SessionStrip: View {
	private static let shownSolves = 30

	let model: TimerModel
	let showsTrace: Bool

	var body: some View {
		VStack(spacing: Spacing.m) {
			if showsTrace {
				Button { model.app.showStats(for: model.filter) } label: {
					Trace(times: recentTimes, capacity: Self.shownSolves)
						.padding(.trailing, Spacing.margin - 4)
						.frame(height: 56)
						.contentShape(.rect)
				}
				.buttonStyle(PressFadeStyle())
				.accessibilityLabel("Recent solves")
				.accessibilityHint("Shows stats for this session")
			}
			StatRow(model: model)
		}
		.padding(.bottom, Spacing.s)
	}

	private var recentTimes: [Double?] {
		model.library.solves(model.filter).prefix(Self.shownSolves).reversed().map { $0.dnf ? nil : $0.time }
	}
}

private struct StatRow: View {
	let model: TimerModel

	var body: some View {
		let blocks = model.settings.device.timerStats
		Group {
			if blocks.count <= 4 {
				HStack(spacing: 0) {
					ForEach(Array(blocks.enumerated()), id: \.offset) { index, block in
						if index > 0 { Spacer(minLength: Spacing.s) }
						StatButton(model: model, block: block)
					}
				}
				.padding(.horizontal, Spacing.margin)
			} else {
				ScrollView(.horizontal) {
					HStack(spacing: Spacing.xl + Spacing.xs) {
						ForEach(Array(blocks.enumerated()), id: \.offset) { _, block in StatButton(model: model, block: block) }
					}
					.padding(.horizontal, Spacing.margin)
				}
				.scrollIndicators(.hidden)
			}
		}
		.frame(height: 62)
	}
}

struct SessionColumn: View {
	let model: TimerModel

	var body: some View {
		VStack(alignment: .trailing, spacing: Spacing.m) {
			ForEach(Array(model.settings.device.timerStats.prefix(3).enumerated()), id: \.offset) { _, block in
				StatButton(model: model, block: block, alignment: .trailing)
			}
		}
	}
}

struct StatButton: View {
	let model: TimerModel
	let block: QuickStatBlock
	var alignment = HorizontalAlignment.leading

	var body: some View {
		let values = QuickStatValues(model: model)
		let text = values.text(for: block)
		Button { values.open(block) } label: { StatLabel(name: block.shortLabel, value: text, color: StatColor.color(block.colorName), alignment: alignment) }
			.buttonStyle(PressFadeStyle())
			.accessibilityElement()
			.accessibilityLabel("\(block.description()), \(text)")
			.accessibilityAddTraits(.isButton)
			.accessibilityAction { values.open(block) }
	}
}

struct StatLabel: View {
	let name: String
	let value: String
	var color = Palette.text
	var alignment = HorizontalAlignment.leading

	var body: some View {
		VStack(alignment: alignment, spacing: -1) {
			Text(value)
				.numerals(36, relativeTo: .largeTitle)
				.foregroundStyle(value == "-" ? Palette.white.opacity(0.25) : color)
				.contentTransition(.numericText())
				.animation(Motion.snappy, value: value)
			Text(name)
				.font(.system(.footnote, weight: .medium))
				.foregroundStyle(Palette.secondaryText)
		}
		.lineLimit(1)
		.minimumScaleFactor(0.6)
		.dynamicTypeSize(...DynamicTypeSize.xLarge)
		.contentShape(.rect)
	}
}
