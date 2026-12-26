import CubeDeskCore
import SwiftUI

struct DeleteAccountScreen: View {
	@Environment(AppModel.self) private var model
	@State private var request = AccountRequest()
	@State private var isAsking = false

	var body: some View {
		SettingsPage("Delete account", subtitle: "This deletes everything here and on cubedesk.io, for good.") {
			SettingsGroup { ForEach(losses, id: \.self) { SettingRow($0) } }
			VStack(alignment: .leading, spacing: Spacing.s) {
				if let error = request.error {
					Text(error.message)
						.font(.subheadline)
						.foregroundStyle(Palette.danger)
				}
				Button { isAsking = true } label: {
					Text(request.isBusy ? "Deleting" : "Delete account").foregroundStyle(Palette.danger)
				}
				.buttonStyle(.secondary)
				.disabled(request.isBusy)
				NavigationLink(value: SettingsRoute.importExport) {
					Text("Save a copy of your solves first").frame(maxWidth: .infinity)
				}
				.buttonStyle(.quiet)
			}
		}
		.alert("Delete \(model.account.account?.username ?? "your account")?", isPresented: $isAsking) {
			Button("Delete forever", role: .destructive, action: delete)
			Button("Cancel", role: .cancel) {}
		} message: {
			Text("This can't be undone.")
		}
	}

	private var losses: [String] {
		let solves = model.library.count(SolveFilter(fromTimerOnly: false))
		let sessions = model.library.sessions.count
		return [
			"\(CountText.solves(solves)) in \(CountText.number(sessions)) \(sessions == 1 ? "session" : "sessions")",
			"Your stats and personal bests",
			"Your settings and events",
			"Everything else you have on cubedesk.io",
		]
	}

	private func delete() {
		request.run { [account = model.account] in try await account.deleteAccount() } then: {}
	}
}
