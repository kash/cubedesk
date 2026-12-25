import SwiftUI

struct AccountScreen: View {
	@Environment(AppModel.self) private var model
	@State private var logOut = LogOutRequest()

	var body: some View {
		SettingsPage(model.account.account?.username ?? "Account", subtitle: model.account.account?.email) {
			SettingsGroup {
				SyncRow()
				DownloadAgainRow()
				SettingLink("Username and email", route: .profile)
				SettingLink("Password", route: .password)
			}
			VStack(spacing: Spacing.s) {
				Button { logOut.prepare(model.sync) } label: {
					ZStack {
						Text("Log out").opacity(logOut.isBusy ? 0 : 1)
						if logOut.isBusy { ProgressView() }
					}
				}
				.buttonStyle(.secondary)
				.allowsHitTesting(!logOut.isBusy)
				NavigationLink(value: SettingsRoute.deleteAccount) {
					Text("Delete account").foregroundStyle(Palette.danger)
				}
				.buttonStyle(.quiet)
			}
			.padding(.top, Spacing.l)
		}
		.alert(logOut.title, isPresented: $logOut.isAsking) {
			Button(logOut.unsent == 0 ? "Log out" : "Log out anyway", role: .destructive) { logOut.confirm(model.account) }
			Button("Cancel", role: .cancel) {}
		} message: {
			Text(logOut.message)
		}
	}
}
