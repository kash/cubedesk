import SwiftUI

struct AccountEditor<Fields: View, Footer: View>: View {
	let title: String
	let submitTitle: String
	let doneTitle: String
	let isReady: Bool
	let request: AccountRequest
	let submit: () -> Void
	@ViewBuilder let fields: Fields
	@ViewBuilder let footer: Footer

	var body: some View {
		ScrollView {
			VStack(spacing: Spacing.m) {
				fields
				if let error = request.error {
					Text(error.message)
						.font(.footnote)
						.foregroundStyle(Palette.danger)
						.multilineTextAlignment(.center)
						.transition(.opacity)
				}
				Button(action: submit) {
					Text(request.isDone ? doneTitle : submitTitle)
						.opacity(request.isBusy && !request.isDone ? 0.5 : 1)
						.contentTransition(.opacity)
				}
				.buttonStyle(.primary)
				.disabled(!isReady)
				.allowsHitTesting(!request.isBusy)
				footer
			}
			.padding(Spacing.xl)
			.frame(maxWidth: 480)
			.frame(maxWidth: .infinity)
			.animation(Motion.snappy, value: request.error)
			.animation(Motion.fade, value: request.isDone)
		}
		.scrollBounceBehavior(.basedOnSize)
		.scrollDismissesKeyboard(.interactively)
		.background(Palette.canvas)
		.inlineTitle(title)
	}
}
