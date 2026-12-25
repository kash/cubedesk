import SwiftUI

struct SettingValueRow: View {
	let title: String
	let value: String
	var font = Font.body

	init(_ title: String, value: String, font: Font = .body) {
		self.title = title
		self.value = value
		self.font = font
	}

	var body: some View {
		LabeledContent {
			Text(value)
				.font(font)
				.foregroundStyle(Palette.secondaryText)
				.contentTransition(.numericText())
		} label: {
			SettingLabel(title)
		}
	}
}
