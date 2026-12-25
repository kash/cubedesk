import CubeDeskCore
import SwiftUI

struct SingleRecord: View {
	let event: EventType
	let best: SingleStat?
	@Environment(\.statsActions) private var actions
	@Environment(\.timerFont) private var timerFont
	@Environment(\.dynamicTypeSize) private var typeSize

	var body: some View {
		if let best {
			Button {
				actions.openSolve(best.solve.id)
			} label: {
				content(best).contentShape(.rect)
			}
			.buttonStyle(PressableStyle())
			.accessibilityElement(children: .ignore)
			.accessibilityLabel("Best single")
			.accessibilityValue(
				[TimeFormat.string(best.time), best.solve.startedAt.map(StatsDate.day)]
					.compactMap(\.self).joined(separator: ", ")
			)
			.accessibilityHint("Opens the solve")
			.accessibilityAddTraits(.isButton)
		} else {
			VStack(alignment: .leading, spacing: 0) {
				title
				time(nil)
				Text("No finished solves yet")
					.font(.subheadline)
					.foregroundStyle(Palette.secondaryText)
			}
			.accessibilityElement(children: .combine)
		}
	}

	private var title: some View {
		Text("Best single")
			.font(.subheadline)
			.foregroundStyle(Palette.secondaryText)
	}

	private func time(_ time: Double?) -> some View {
		Text(TimeFormat.string(time))
			.font(timerFont.font(size: 76, weight: .medium, relativeTo: .largeTitle))
			.tracking(-2)
			.foregroundStyle(Palette.text)
			.lineLimit(1)
			.minimumScaleFactor(0.35)
			.contentTransition(.numericText())
	}

	private func content(_ best: SingleStat) -> some View {
		VStack(alignment: .leading, spacing: 0) {
			title
			HStack(spacing: Spacing.l) {
				time(best.time)
				Spacer(minLength: 0)
				if !typeSize.isAccessibilitySize {
					ScrambleDrawingView(
						scramble: best.solve.scramble, scrambleTypeID: event.scramble, frontOnly: true
					)
					.frame(maxWidth: 56, maxHeight: 56)
				}
			}
			if let date = best.solve.startedAt {
				Text("\(StatsDate.day(date)), \(DateText.relative(date))")
					.font(.subheadline)
					.foregroundStyle(Palette.secondaryText)
			}
		}
	}
}
