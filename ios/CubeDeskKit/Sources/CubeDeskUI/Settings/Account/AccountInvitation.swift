import CubeDeskCore
import SwiftUI

struct AccountInvitation: View {
	let solves: Int
	let open: (AccountStep) -> Void

	var body: some View {
		VStack(alignment: .leading, spacing: Spacing.xl) {
			VStack(alignment: .leading, spacing: Spacing.xs) {
				if solves > 0 {
					Text(CountText.number(solves))
						.numerals(104, relativeTo: .largeTitle)
						.foregroundStyle(Palette.text)
						.contentTransition(.numericText())
						.lineLimit(1)
						.minimumScaleFactor(0.5)
						.dynamicTypeSize(...DynamicTypeSize.xxLarge)
						.padding(.top, -14)
						.padding(.bottom, -6)
				}
				Text(headline)
					.font(.system(.title3, weight: .bold))
					.foregroundStyle(Palette.text)
				Text(message)
					.font(.body)
					.foregroundStyle(Palette.secondaryText)
			}
			.fixedSize(horizontal: false, vertical: true)
			.accessibilityElement(children: .combine)
			ViewThatFits(in: .horizontal) {
				HStack(spacing: Spacing.s) { buttons }
				VStack(spacing: Spacing.s) { buttons }
			}
		}
	}

	@ViewBuilder
	private var buttons: some View {
		Button { open(.signUp) } label: { Text("Create account").fixedSize(horizontal: true, vertical: false) }
			.buttonStyle(.primary)
		Button { open(.logIn) } label: { Text("Log in").fixedSize(horizontal: true, vertical: false) }
			.buttonStyle(.quiet)
	}

	private var headline: String {
		switch solves {
		case 0: "Keep every solve"
		case 1: "solve, only on this iPhone"
		default: "solves, only on this iPhone"
		}
	}

	private var message: String {
		switch solves {
		case 0: "An account saves your times and syncs them with cubedesk.io."
		case 1: "Create an account and it comes along, saved and synced with cubedesk.io."
		default: "Create an account and they all come along, saved and synced with cubedesk.io."
		}
	}
}
