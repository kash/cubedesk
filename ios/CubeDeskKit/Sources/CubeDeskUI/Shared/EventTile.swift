import CubeDeskCore
import SwiftUI

struct EventTile: View {
	let event: EventType
	let count: Int
	let isSelected: Bool

	var body: some View {
		VStack(alignment: .leading, spacing: 2) {
			Text(event.name)
				.font(.body.weight(.semibold))
				.foregroundStyle(isSelected ? Palette.onAccent : Palette.text)
				.lineLimit(2)
			if count > 0 {
				Text(CountText.solves(count))
					.font(.caption)
					.foregroundStyle(isSelected ? Palette.onAccent.opacity(0.6) : Palette.tertiaryText)
					.lineLimit(1)
			}
		}
		.minimumScaleFactor(0.7)
		.padding(.horizontal, Spacing.m)
		.padding(.vertical, Spacing.s)
		.frame(maxWidth: .infinity, minHeight: 64, maxHeight: .infinity, alignment: .leading)
		.background(isSelected ? Palette.white : Palette.raised, in: .rect(cornerRadius: Radius.tile, style: .continuous))
		.contentShape(.rect)
		.accessibilityElement(children: .combine)
		.accessibilityAddTraits(isSelected ? .isSelected : [])
	}
}

struct EventTileStyle: ButtonStyle {
	func makeBody(configuration: Configuration) -> some View {
		configuration.label
			.scaleEffect(configuration.isPressed ? 0.96 : 1)
			.animation(Motion.press, value: configuration.isPressed)
	}
}
