import SwiftUI

struct WelcomeTitle: View {
	let text: String
	var color = Palette.text

	var body: some View {
		Text(text)
			.font(.system(.largeTitle, weight: .bold))
			.tracking(-0.8)
			.foregroundStyle(color)
			.lineLimit(2)
			.minimumScaleFactor(0.7)
			.fixedSize(horizontal: false, vertical: true)
			.accessibilityAddTraits(.isHeader)
	}
}

struct WelcomeDetail: View {
	let text: String
	var color = Palette.secondaryText

	var body: some View {
		Text(text)
			.font(.system(.body, weight: .medium))
			.foregroundStyle(color)
			.fixedSize(horizontal: false, vertical: true)
	}
}
