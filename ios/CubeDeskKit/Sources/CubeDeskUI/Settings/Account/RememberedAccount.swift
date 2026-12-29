import CubeDeskData
import SwiftUI

struct RememberedAccount: View {
	let account: Account
	let logIn: () -> Void
	let forget: () -> Void

	var body: some View {
		ZStack(alignment: .trailing) {
			Button(action: logIn) {
				row
					.padding(.trailing, ControlHeight.compact)
					.padding(Spacing.m)
					.contentShape(.rect)
			}
			.buttonStyle(PressFadeStyle())
			.accessibilityLabel("Log in as \(account.username)")
			.accessibilityValue(account.email)
			Button("Forget \(account.username) on this device", systemImage: "xmark", action: forget)
				.labelStyle(.iconOnly)
				.buttonStyle(.quiet)
				.padding(.trailing, Spacing.s)
		}
		.outlined(radius: Radius.card, color: Palette.line)
	}

	private var row: some View {
		HStack(spacing: Spacing.m) {
			Avatar(account: account)
			VStack(alignment: .leading, spacing: 1) {
				Text(account.username)
					.font(.system(.body, weight: .semibold))
					.foregroundStyle(Palette.text)
				Text(account.email)
					.font(.subheadline)
					.foregroundStyle(Palette.secondaryText)
			}
			.lineLimit(1)
			.truncationMode(.middle)
			.multilineTextAlignment(.leading)
			Spacer(minLength: 0)
		}
	}
}
