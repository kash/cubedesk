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

extension AnyTransition {
	static var swap: AnyTransition {
		.asymmetric(
			insertion: .opacity.animation(.easeOut(duration: 0.3).delay(0.14)),
			removal: .opacity.animation(.easeOut(duration: 0.14))
		)
	}
}
