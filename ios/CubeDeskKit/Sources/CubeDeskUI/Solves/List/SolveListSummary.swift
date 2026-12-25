import CubeDeskCore
import SwiftUI

struct SolveListSummary: View {
	let contents: SolveListContents
	@Environment(AppModel.self) private var model

	var body: some View {
		ViewThatFits(in: .horizontal) {
			HStack(alignment: .firstTextBaseline, spacing: Spacing.l) { items }
			VStack(alignment: .leading, spacing: Spacing.xs) { items }
		}
		.lineLimit(1)
		.contentTransition(.numericText())
		.frame(maxWidth: .infinity, alignment: .leading)
		.padding(.horizontal, Spacing.l)
	}

	@ViewBuilder private var items: some View {
		Text(CountText.solves(contents.solves.count))
			.font(.subheadline)
			.foregroundStyle(Palette.secondaryText)
		if contents.hasOneEvent {
			if let best = contents.best { figure("Best", best) }
			if let mean = contents.mean { figure("Mean", mean) }
		}
	}

	private func figure(_ label: String, _ time: Double) -> some View {
		HStack(alignment: .firstTextBaseline, spacing: 6) {
			Text(label)
				.font(.subheadline)
				.foregroundStyle(Palette.secondaryText)
			Text(TimeFormat.string(time, decimals: model.settings.timerDecimalPoints))
				.font(
					TimerFont(family: model.settings.device.timerFont)
						.font(size: 16, weight: .medium, relativeTo: .subheadline)
				)
				.foregroundStyle(Palette.text)
		}
		.accessibilityElement(children: .combine)
	}
}
