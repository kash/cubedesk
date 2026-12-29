import CubeDeskCore
import SwiftUI

struct AccountInvitation: View {
	let solves: Int
	let open: (AccountStep) -> Void

	var body: some View {
		VStack(alignment: .leading, spacing: Spacing.l) {
			VStack(alignment: .leading, spacing: Spacing.xs) {
				Text("Sync your solves")
					.font(.system(.body, weight: .semibold))
					.foregroundStyle(Palette.text)
				Text(message)
					.font(.subheadline)
					.foregroundStyle(Palette.secondaryText)
			}
			.fixedSize(horizontal: false, vertical: true)
			.accessibilityElement(children: .combine)
			ViewThatFits(in: .horizontal) {
				HStack(spacing: Spacing.s) { buttons }
				VStack(spacing: Spacing.s) { buttons }
			}
		}
		.padding(Spacing.l)
		.panel()
	}

	@ViewBuilder
	private var buttons: some View {
		Button { open(.signUp) } label: { Text("Create account").fixedSize(horizontal: true, vertical: false) }
			.buttonStyle(.primary)
		Button { open(.logIn) } label: { Text("Log in").fixedSize(horizontal: true, vertical: false) }
			.buttonStyle(.secondary)
	}

	private var message: String {
		switch solves {
		case 0: "An account saves your times and syncs them with cubedesk.io."
		case 1: "Your solve is saved on this iPhone. You can import it when you log in."
		default: "Your \(CountText.solves(solves)) are saved on this iPhone. You can import them when you log in."
		}
	}
}
