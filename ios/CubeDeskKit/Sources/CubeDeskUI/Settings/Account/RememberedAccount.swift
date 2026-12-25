import CubeDeskData
import SwiftUI

struct RememberedAccount: View {
	let account: Account
	var action: (() -> Void)?

	var body: some View {
		if let action {
			Button(action: action) {
				row.overlay(alignment: .trailing) {
					Text("Log in")
						.font(.system(.subheadline, weight: .medium))
						.foregroundStyle(Palette.text)
						.padding(.trailing, Spacing.l)
				}
			}
			.buttonStyle(PressFadeStyle())
			.accessibilityLabel("Log in as \(account.username)")
		} else {
			row
		}
	}

	private var row: some View {
		HStack(spacing: Spacing.m) {
			Monogram(name: account.username)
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
			Spacer(minLength: action == nil ? 0 : 64)
		}
		.padding(Spacing.m)
		.outlined(radius: Radius.card, color: Palette.line)
		.accessibilityElement(children: .combine)
	}
}
