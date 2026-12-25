import CubeDeskCore
import CubeDeskData
import SwiftUI

struct AccountSection: View {
	let open: (AccountStep) -> Void
	@Environment(AppModel.self) private var model

	var body: some View {
		SettingsSection {
			if let account = model.account.account {
				if model.sync.status == .loginExpired { loginExpired }
				NavigationLink(value: SettingsRoute.account) { summary(of: account) }
			} else {
				invitation
			}
			NavigationLink(value: SettingsRoute.devices) {
				SettingValueRow("Smart cubes and timers", value: deviceCount)
			}
		}
	}

	private var deviceCount: String {
		let count = model.environment.smartDevices.devices.count
		return count == 0 ? "" : CountText.number(count)
	}

	private var invitation: some View {
		VStack(alignment: .leading, spacing: Spacing.l) {
			VStack(alignment: .leading, spacing: Spacing.xs) {
				Text("Keep every solve")
					.font(.title2.weight(.semibold))
					.foregroundStyle(Palette.text)
				Text(invitationMessage)
					.font(.subheadline)
					.foregroundStyle(Palette.secondaryText)
			}
			.fixedSize(horizontal: false, vertical: true)
			ViewThatFits(in: .horizontal) {
				HStack(spacing: Spacing.m) { invitationButtons(keepingOneLine: true) }
				VStack(spacing: Spacing.m) { invitationButtons(keepingOneLine: false) }
			}
		}
		.padding(.vertical, Spacing.s)
	}

	@ViewBuilder
	private func invitationButtons(keepingOneLine: Bool) -> some View {
		Button { open(.signUp) } label: {
			Text("Create account").fixedSize(horizontal: keepingOneLine, vertical: true)
		}
		.buttonStyle(.primary)
		Button { open(.logIn) } label: {
			Text("Log in").fixedSize(horizontal: keepingOneLine, vertical: true)
		}
		.buttonStyle(.secondary)
	}

	private var invitationMessage: String {
		let count = model.library.count(SolveFilter(fromTimerOnly: false))
		let start = "An account saves your times and syncs them with cubedesk.io."
		return switch count {
		case 0: start
		case 1: "\(start) The solve on this phone comes along."
		default: "\(start) The \(CountText.solves(count)) on this phone come along."
		}
	}

	private var loginExpired: some View {
		VStack(alignment: .leading, spacing: Spacing.m) {
			SettingLabel("Log in again to keep syncing", detail: loginExpiredMessage)
			Button("Log in") { open(.logIn) }.buttonStyle(.primary)
		}
		.padding(.vertical, Spacing.s)
	}

	private var loginExpiredMessage: String {
		let waiting = model.sync.pendingChanges
		let changes = waiting == 0 ? "" : " \(SyncSummary.changes(waiting)) will sync as soon as you're back."
		return "Everything on this phone is safe.\(changes)"
	}

	private func summary(of account: Account) -> some View {
		VStack(alignment: .leading, spacing: 3) {
			Text(account.username)
				.font(.title3.weight(.semibold))
				.foregroundStyle(Palette.text)
			Text(account.email)
				.font(.subheadline)
				.foregroundStyle(Palette.secondaryText)
		}
		.lineLimit(1)
		.minimumScaleFactor(0.7)
		.padding(.vertical, Spacing.xs)
	}
}

extension AccountStep: Identifiable {
	var id: Self { self }
}
