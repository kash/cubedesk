import CubeDeskCore
import CubeDeskData
import SwiftUI

struct AccountHeader: View {
	let open: (AccountStep) -> Void
	@Environment(AppModel.self) private var model

	var body: some View {
		if let account = model.account.account {
			NavigationLink(value: SettingsRoute.account) { person(account) }
				.buttonStyle(PressFadeStyle())
		} else if let remembered = model.account.remembered {
			RememberedAccount(account: remembered) { open(.logIn) }
		} else {
			AccountInvitation(solves: model.library.count(SolveFilter(fromTimerOnly: false)), open: open)
		}
	}

	private func person(_ account: Account) -> some View {
		HStack(spacing: Spacing.m) {
			Monogram(name: account.username)
			VStack(alignment: .leading, spacing: 1) {
				Text(account.username)
					.font(.system(.body, weight: .semibold))
					.foregroundStyle(Palette.text)
					.lineLimit(1)
					.minimumScaleFactor(0.7)
				TimelineView(.periodic(from: .now, by: 20)) { context in
					let summary = SyncSummary(model.sync, now: context.date)
					Text(summary.line)
						.font(.subheadline)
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
