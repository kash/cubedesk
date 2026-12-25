import CubeDeskCore
import SwiftUI

struct DeleteAccountScreen: View {
	@Environment(AppModel.self) private var model
	@State private var request = AccountRequest()
	@State private var isAsking = false

	var body: some View {
		ScrollView {
			VStack(alignment: .leading, spacing: Spacing.xl) {
				VStack(alignment: .leading, spacing: Spacing.s) {
					Text("This removes everything")
						.font(.title2.weight(.semibold))
						.foregroundStyle(Palette.text)
						.accessibilityAddTraits(.isHeader)
					Text("Your account is deleted here and on cubedesk.io, for good:")
						.foregroundStyle(Palette.secondaryText)
				}
				VStack(alignment: .leading, spacing: Spacing.m) {
					ForEach(losses, id: \.self) { loss in
						HStack(alignment: .firstTextBaseline, spacing: Spacing.m) {
							Image(systemName: "minus").foregroundStyle(Palette.tertiaryText)
							Text(loss).foregroundStyle(Palette.text)
						}
						.accessibilityElement(children: .combine)
					}
				}
				NavigationLink(value: SettingsRoute.importExport) {
					Text("Save a copy of your solves first").underline()
				}
				.buttonStyle(.quiet)
				.padding(.leading, -Spacing.m)
				VStack(spacing: Spacing.m) {
					if let error = request.error {
						Text(error.message)
							.font(.footnote)
							.foregroundStyle(Palette.danger)
							.multilineTextAlignment(.center)
					}
					Button { isAsking = true } label: {
						Text(request.isBusy ? "Deleting" : "Delete account").foregroundStyle(Palette.danger)
					}
					.buttonStyle(.secondary)
					.disabled(request.isBusy)
				}
			}
			.fixedSize(horizontal: false, vertical: true)
			.padding(Spacing.xl)
			.frame(maxWidth: 520)
			.frame(maxWidth: .infinity)
		}
		.background(Palette.canvas)
		.inlineTitle("Delete account")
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
			"\(CountText.solves(solves)) in \(sessions) \(sessions == 1 ? "session" : "sessions")",
			"Your stats and personal bests",
			"Your settings and event types",
			"Everything else you have on cubedesk.io",
		]
	}

	private func delete() {
		request.run { [account = model.account] in try await account.deleteAccount() } then: {}
	}
}
