import CubeDeskCore
import SwiftUI

struct ScrambleStatsModule: View {
	let model: TimerModel
	@Environment(\.verticalSizeClass) private var height

	var body: some View {
		let inColumn = height == .compact
		HStack(spacing: inColumn ? Spacing.m : Spacing.xl) {
			ScrambleModule(model: model, alongsideStats: true)
			SessionStats(model: model)
		}
		.padding(.leading, inColumn ? Spacing.m : ModuleBox.inset)
		.padding(.trailing, ModuleBox.inset)
		.padding(.vertical, inColumn || model.input == .touch ? Spacing.m : Spacing.s)
		.padding(.top, inColumn ? Spacing.xl : 0)
		.dynamicTypeSize(...DynamicTypeSize.accessibility1)
	}
}

private struct SessionStats: View {
	let model: TimerModel

	var body: some View {
		let count = model.library.statistics(model.filter).value?.solveCount
		VStack(spacing: 0) {
			row("Solves", value: count.map(CountText.number) ?? "—")
			stat("Best", block: QuickStatBlock(.single, .best, session: true), color: Palette.best)
			Divider().padding(.vertical, Spacing.xs)
			ForEach([5, 12, 50, 100], id: \.self) { count in
				stat("ao\(count)", block: QuickStatBlock(.average, .current, session: true, averageCount: count))
			}
		}
		.frame(maxWidth: .infinity, maxHeight: 180)
		.lineLimit(1)
		.minimumScaleFactor(0.65)
	}

	@ViewBuilder
	private func stat(_ label: String, block: QuickStatBlock, color: Color = Palette.text) -> some View {
		let values = QuickStatValues(model: model)
		if let time = values.value(of: block)?.time {
			let text = TimeFormat.string(time, decimals: model.decimals)
			row(label, value: text, color: time < 0 ? Palette.red : color)
				.accessibilityLabel("\(block.description()), \(text)")
				.moduleValue { values.open(block) }
		} else {
			row(label, value: "—", color: Palette.tertiaryText)
				.accessibilityLabel("\(block.description()), unavailable")
		}
	}

	private func row(_ label: String, value: String, color: Color = Palette.text) -> some View {
		HStack(spacing: Spacing.xs) {
			Text(label)
				.font(.system(.subheadline, weight: .medium))
				.foregroundStyle(Palette.secondaryText)
			Spacer(minLength: 0)
			Text(value)
				.font(.body.weight(.semibold).monospacedDigit())
				.foregroundStyle(color)
				.contentTransition(.numericText())
		}
		.frame(maxHeight: .infinity)
		.accessibilityElement(children: .combine)
	}
}
