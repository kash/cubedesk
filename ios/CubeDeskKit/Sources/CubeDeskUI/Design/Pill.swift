import SwiftUI

public struct Pill: View {
	private let title: String
	private let systemImage: String?
	private let isSelected: Bool

	public init(_ title: String, systemImage: String? = nil, isSelected: Bool = false) {
		self.title = title
		self.systemImage = systemImage
		self.isSelected = isSelected
	}

	public var body: some View {
		HStack(spacing: 6) {
			if let systemImage {
				Image(systemName: systemImage).imageScale(.small)
			}
			Text(title)
		}
		.font(.system(.subheadline, weight: .medium))
		.foregroundStyle(isSelected ? Palette.onAccent : Palette.text)
		.lineLimit(1)
		.padding(.horizontal, 13)
		.frame(minHeight: ControlHeight.small)
		.background(isSelected ? Palette.white : .clear, in: .capsule)
		.overlay { Capsule().strokeBorder(isSelected ? .clear : Palette.border, lineWidth: 1) }
		.contentShape(.capsule)
	}
}
