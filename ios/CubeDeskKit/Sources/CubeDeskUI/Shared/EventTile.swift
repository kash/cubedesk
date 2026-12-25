import CubeDeskCore
import SwiftUI

struct EventTile: View {
	let event: EventType
	let isSelected: Bool
	@ScaledMetric(relativeTo: .footnote) private var iconSize: CGFloat = 46

	var body: some View {
		VStack(spacing: Spacing.s) {
			EventIcon(event: event, size: min(iconSize, 72), isLit: isSelected)
			Text(event.name)
				.font(.system(.footnote, weight: .semibold))
				.foregroundStyle(isSelected ? Palette.text : Palette.secondaryText)
				.multilineTextAlignment(.center)
				.lineLimit(2, reservesSpace: true)
				.minimumScaleFactor(0.8)
		}
		.padding(.horizontal, Spacing.xs)
		.padding(.top, Spacing.m)
		.padding(.bottom, Spacing.xs)
		.frame(maxWidth: .infinity)
		.background { if isSelected { Color.clear.panel(radius: Radius.tile) } }
		.contentShape(.rect)
		.accessibilityElement(children: .combine)
		.accessibilityAddTraits(isSelected ? .isSelected : [])
	}
}

struct EventTileStyle: ButtonStyle {
	func makeBody(configuration: Configuration) -> some View {
		configuration.label
			.scaleEffect(configuration.isPressed ? 0.96 : 1)
			.opacity(configuration.isPressed ? 0.7 : 1)
			.animation(Motion.press, value: configuration.isPressed)
	}
}
