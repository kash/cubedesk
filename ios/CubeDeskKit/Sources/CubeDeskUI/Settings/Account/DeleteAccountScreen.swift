import CubeDeskCore
import SwiftUI

struct DeleteAccountScreen: View {
	@Environment(AppModel.self) private var model
	@State private var request = AccountRequest()
	@State private var isAsking = false

	var body: some View {
		let solves = model.library.count(SolveFilter(fromTimerOnly: false))
		SettingsPage("Delete account", subtitle: "Deletes this here and on cubedesk.io, for good.") {
			VStack(alignment: .leading, spacing: 0) {
				Text(CountText.number(solves))
					.numerals(104, relativeTo: .largeTitle)
					.foregroundStyle(Palette.text)
					.lineLimit(1)
					.minimumScaleFactor(0.5)
					.dynamicTypeSize(...DynamicTypeSize.xxLarge)
					.padding(.vertical, -14)
				Text(solves == 1 ? "solve" : "solves")
					.font(.system(.title3, weight: .bold))
					.foregroundStyle(Palette.text)
			}
			.accessibilityElement(children: .combine)
			SettingsGroup {
				SettingRow(sessionText)
				SettingRow("Your stats and personal bests")
				SettingRow("Your settings and events")
				SettingRow("Everything else you have on cubedesk.io")
			}
			VStack(spacing: Spacing.s) {
				if let error = request.error {
					Text(error.message)
						.font(.subheadline)
						.foregroundStyle(Palette.danger)
						.frame(maxWidth: .infinity, alignment: .leading)
				}
				Button { isAsking = true } label: {
					Text(request.isBusy ? "Deleting" : "Delete account").foregroundStyle(Palette.danger)
				}
				.buttonStyle(.secondary)
				.disabled(request.isBusy)
				NavigationLink(value: SettingsRoute.importExport) { Text("Save a copy of your solves first") }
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

	private var sessionText: String {
		let count = model.library.sessions.count
		return count == 1 ? "Your session" : "Your \(CountText.number(count)) sessions"
	}

	private func delete() {
		request.run { [account = model.account] in try await account.deleteAccount() } then: {}
	}
}
