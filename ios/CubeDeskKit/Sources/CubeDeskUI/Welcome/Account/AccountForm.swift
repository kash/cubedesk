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
		VStack(spacing: Spacing.m) {
			VStack(spacing: Spacing.xs) {
				Text(title)
					.font(.title2.weight(.semibold))
					.foregroundStyle(Palette.text)
					.accessibilityAddTraits(.isHeader)
				if let message {
					Text(message)
						.font(.subheadline)
						.foregroundStyle(Palette.secondaryText)
				}
			}
			.padding(.bottom, Spacing.xs)
			fields
			if let error {
				Text(error)
					.font(.footnote)
					.foregroundStyle(Palette.danger)
					.frame(maxWidth: .infinity)
					.transition(.opacity)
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
		.animation(Motion.snappy, value: error)
	}
}
