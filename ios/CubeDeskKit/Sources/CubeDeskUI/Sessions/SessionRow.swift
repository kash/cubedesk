import CubeDeskCore
import SwiftUI

struct SessionRow: View {
	static let outset: CGFloat = 14

	let name: String
	let summary: String
	var figure: (name: String, time: Double)?
	var isCurrent = false
	var hasLine = false
	@Environment(AppModel.self) private var model
	@Environment(\.dynamicTypeSize) private var typeSize

	var body: some View {
		HStack(spacing: Spacing.l) {
			lines(name, summary, alignment: .leading)
				.frame(maxWidth: .infinity, alignment: .leading)
			if let figure {
				lines(
					TimeFormat.string(figure.time, decimals: model.settings.timerDecimalPoints), figure.name,
					alignment: .trailing
				)
				.monospacedDigit()
				.fixedSize()
			}
		}
		.padding(.horizontal, Self.outset)
		.padding(.vertical, Spacing.m)
		.frame(minHeight: 68)
		.background { if isCurrent { Color.clear.panel() } }
		.overlay(alignment: .bottom) { if hasLine { Hairline().padding(.horizontal, Self.outset) } }
		.padding(.horizontal, Spacing.margin - Self.outset)
		.contentShape(.rect)
		.accessibilityElement(children: .combine)
		.accessibilityAddTraits(isCurrent ? .isSelected : [])
	}

	private func lines(_ title: String, _ detail: String, alignment: HorizontalAlignment) -> some View {
		VStack(alignment: alignment, spacing: 2) {
			Text(title)
				.font(.system(.body, weight: .medium))
				.foregroundStyle(Palette.text)
			Text(detail)
				.font(.system(.footnote))
				.foregroundStyle(Palette.secondaryText)
		}
		.lineLimit(typeSize.isAccessibilitySize ? 3 : 1)
	}
}

struct SessionRowStyle: ButtonStyle {
	func makeBody(configuration: Configuration) -> some View {
		configuration.label
			.background {
				RoundedRectangle(cornerRadius: Radius.card, style: .continuous)
					.fill(Palette.surface)
					.padding(.horizontal, Spacing.margin - SessionRow.outset)
					.opacity(configuration.isPressed ? 1 : 0)
			}
			.animation(configuration.isPressed ? nil : Motion.fade, value: configuration.isPressed)
	}
}
