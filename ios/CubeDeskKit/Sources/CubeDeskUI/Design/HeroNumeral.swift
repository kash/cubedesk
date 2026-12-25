import SwiftUI

public struct HeroNumeral: View {
	private let text: String
	private let color: Color

	public init(_ text: String, color: Color = Palette.text) {
		self.text = text
		self.color = color
	}

	public var body: some View {
		Text(text).numerals(40, relativeTo: .largeTitle).foregroundStyle(color).contentTransition(.numericText())
	}
}
