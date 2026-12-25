import SwiftUI

struct AccountScreen: View {
	@Environment(AppModel.self) private var model
	@State private var logOut = LogOutRequest()

	var body: some View {
		List {
			SettingsSection {
				NavigationLink(value: SettingsRoute.profile) {
					SettingLabel("Username and email", detail: identity)
				}
				NavigationLink(value: SettingsRoute.password) { SettingLabel("Change password") }
			}
			SettingsSection {
				Button { logOut.prepare(model.sync) } label: {
					HStack {
						SettingLabel("Log out")
						Spacer()
						if logOut.isBusy { ProgressView() }
					}
				}
				.disabled(logOut.isBusy)
			}
			SettingsSection {
				NavigationLink(value: SettingsRoute.deleteAccount) {
					Text("Delete account").foregroundStyle(Palette.danger)
				}
			}
		}
		.settingsList()
		.inlineTitle("Account")
		.alert(logOut.title, isPresented: $logOut.isAsking) {
			Button(logOut.unsent == 0 ? "Log out" : "Log out anyway", role: .destructive) { logOut.confirm(model.account) }
			Button("Cancel", role: .cancel) {}
		} message: {
			Text(logOut.message)
		}
	}

	private var identity: String {
		guard let account = model.account.account else { return "" }
		return "\(account.username)\n\(account.email)"
	}
}
