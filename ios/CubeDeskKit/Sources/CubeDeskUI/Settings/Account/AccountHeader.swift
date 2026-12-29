import CubeDeskCore
import CubeDeskData
import SwiftUI

struct AccountHeader: View {
	let open: (AccountStep) -> Void
	@State private var usesAnotherAccount = false
	@Environment(AppModel.self) private var model

	var body: some View {
		if let account = model.account.account {
			NavigationLink(value: SettingsRoute.account) { person(account) }
				.buttonStyle(PressFadeStyle())
		} else if let remembered = model.account.remembered {
			VStack(spacing: Spacing.xs) {
				RememberedAccount(account: remembered, logIn: { open(.logIn) }, forget: model.account.forgetRemembered)
				Button("Log in to a different account") { usesAnotherAccount = true }
					.buttonStyle(.quiet)
			}
			.sheet(isPresented: $usesAnotherAccount) {
				AccountSheet(step: .logIn, usesRememberedAccount: false)
			}
		} else {
			AccountInvitation(solves: model.library.count(SolveFilter(fromTimerOnly: false)), open: open)
		}
	}

	private func person(_ account: Account) -> some View {
		HStack(spacing: Spacing.m) {
			Avatar(account: account)
			VStack(alignment: .leading, spacing: 2) {
				Text(account.username)
					.font(.system(.body, weight: .semibold))
					.foregroundStyle(Palette.text)
					.lineLimit(1)
					.minimumScaleFactor(0.7)
				TimelineView(.periodic(from: .now, by: 20)) { context in
					let summary = SyncSummary(model.sync, now: context.date)
					Text(summary.line)
						.font(.footnote)
						.foregroundStyle(summary.needsAttention ? Palette.waiting : Palette.secondaryText)
						.contentTransition(.opacity)
						.animation(Motion.fade, value: summary)
				}
			}
			Spacer(minLength: 0)
			Image(systemName: "chevron.right")
				.font(.system(size: 13, weight: .medium))
				.foregroundStyle(Palette.tertiaryText)
		}
		.contentShape(.rect)
		.accessibilityElement(children: .combine)
	}
}

extension AccountStep: Identifiable {
	var id: Self { self }
}
