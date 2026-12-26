import SwiftUI

struct AccountForm<Fields: View, Footer: View>: View {
	let title: String
	var message: String?
	let submitTitle: String
	let isReady: Bool
	let isBusy: Bool
	let error: String?
	let submit: () -> Void
	@ViewBuilder let fields: Fields
	@ViewBuilder let footer: Footer

	var body: some View {
		VStack(spacing: Spacing.l) {
			VStack(spacing: Spacing.s) {
				WelcomeTitle(text: title)
				if let message { WelcomeDetail(text: message) }
			}
			VStack(spacing: 10) {
				fields
				if let error {
					Text(error)
						.font(.system(.footnote))
						.foregroundStyle(Palette.danger)
						.transition(.opacity)
				}
			}
			Button(action: submit) {
				Text(submitTitle).opacity(isBusy ? 0.5 : 1)
			}
			.buttonStyle(.primary)
			.disabled(!isReady)
			.allowsHitTesting(!isBusy)
			.accessibilityValue(isBusy ? "Working" : "")
			footer
		}
		.multilineTextAlignment(.center)
		.animation(Motion.fade, value: error)
	}
}
