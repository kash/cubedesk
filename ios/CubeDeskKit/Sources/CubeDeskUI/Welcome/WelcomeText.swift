import SwiftUI

struct WelcomeTitle: View {
	let text: String

	var body: some View {
		Text(text)
			.font(.system(.title2, weight: .semibold))
			.foregroundStyle(Palette.text)
			.fixedSize(horizontal: false, vertical: true)
			.accessibilityAddTraits(.isHeader)
	}
}

struct WelcomeDetail: View {
	let text: String

	var body: some View {
		Text(text)
			.font(.system(.subheadline))
			.foregroundStyle(Palette.secondaryText)
			.fixedSize(horizontal: false, vertical: true)
	}
}
