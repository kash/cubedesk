import CubeDeskCore
import SwiftUI

struct SessionRow: View {
	let name: String
	let summary: String
	var overview: SessionOverview?
	var isCurrent = false
	var isCompact = false
	var showsFigures = true
	var figureWidth: CGFloat = 0
	@Environment(AppModel.self) private var model
	@Environment(\.dynamicTypeSize) private var typeSize

	var body: some View {
		HStack(spacing: 14) {
			VStack(alignment: .leading, spacing: 3) {
				Text(name)
					.font(.system(isCompact ? .body : .title3, weight: .semibold))
					.tracking(-0.2)
					.foregroundStyle(Palette.text)
				Text(summary)
					.font(.system(.subheadline, weight: .medium))
					.foregroundStyle(Palette.secondaryText)
			}
			.lineLimit(typeSize.isAccessibilitySize ? 3 : 1)
			.frame(maxWidth: .infinity, alignment: .leading)
			if showsFigures, let overview {
				if overview.recentTimes.count > 2, !typeSize.isAccessibilitySize {
					Trace(times: overview.recentTimes, style: .mini)
						.frame(width: isCompact ? 58 : 74, height: isCompact ? 22 : 26)
				}
				if let figure = overview.figure {
					Text(TimeFormat.string(figure, decimals: model.settings.timerDecimalPoints))
						.numerals(isCompact ? 28 : 34)
						.foregroundStyle(Palette.text)
						.lineLimit(1)
						.fixedSize()
						.frame(minWidth: figureWidth, alignment: .trailing)
				}
			}
		}
		.padding(.horizontal, Spacing.margin)
		.padding(.vertical, Spacing.s)
		.frame(minHeight: isCompact ? 64 : 80)
		.background {
			if isCurrent {
				Color.clear.panel().padding(.horizontal, 10)
			}
		}
		.contentShape(.rect)
		.accessibilityElement(children: .combine)
		.accessibilityAddTraits(isCurrent ? .isSelected : [])
	}
}

struct SessionRowStyle: ButtonStyle {
	func makeBody(configuration: Configuration) -> some View {
		configuration.label
			.background {
				RoundedRectangle(cornerRadius: Radius.card, style: .continuous)
					.fill(Palette.surface)
					.padding(.horizontal, 10)
					.opacity(configuration.isPressed ? 1 : 0)
			}
			.scaleEffect(configuration.isPressed ? 0.98 : 1)
			.animation(configuration.isPressed ? nil : Motion.fade, value: configuration.isPressed)
	}
}
