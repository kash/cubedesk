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
		SettingsPage(title) {
			VStack(alignment: .leading, spacing: Spacing.l) {
				fields
				if let error = request.error {
					Text(error.message)
						.font(.subheadline)
						.foregroundStyle(Palette.danger)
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
				.padding(.top, Spacing.s)
				footer
			}
			.animation(Motion.snappy, value: request.error)
			.animation(Motion.fade, value: request.isDone)
		}
	}
}
