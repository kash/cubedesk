import SwiftUI

public struct StatTile: View {
	private let label: String
	private let value: String
	private let tint: Color
	private let font: TimerFont

	public init(_ label: String, value: String, tint: Color = Palette.text, font: TimerFont = .robotoMono) {
		self.label = label
		self.value = value
		self.tint = tint
		self.font = font
	}

	public var body: some View {
		VStack(alignment: .leading, spacing: Spacing.xs) {
			Text(label)
				.font(.caption)
				.foregroundStyle(Palette.secondaryText)
			Text(value)
				.font(font.font(size: 20, weight: .medium, relativeTo: .title3))
				.foregroundStyle(tint)
				.contentTransition(.numericText())
		}
		.lineLimit(1)
		.minimumScaleFactor(0.6)
		.cardSurface(padding: Spacing.m, radius: Radius.tile)
		.accessibilityElement(children: .combine)
	}
}
