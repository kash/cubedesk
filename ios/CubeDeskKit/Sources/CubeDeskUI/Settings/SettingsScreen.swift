import SwiftUI

struct SettingsScreen: View {
	@Environment(AppModel.self) private var model
	@State private var path: [SettingsRoute] = []
	@State private var accountStep: AccountStep?

	var body: some View {
		NavigationStack(path: $path) {
			ScrollViewReader { scroll in
				List {
					AccountSection { accountStep = $0 }
					TimerSection()
					AppearanceSection()
					DataSection()
					AboutSection()
				}
				.settingsList()
				.onChange(of: model.settings.device.timerLayout) { keepLayoutVisible(scroll) }
			}
			.navigationTitle("Settings")
			.navigationDestination(for: SettingsRoute.self, destination: destination)
		}
		.sheet(item: $accountStep) { AccountSheet(step: $0) }
		.onChange(of: model.account.account?.id) { path = [] }
	}

	private func keepLayoutVisible(_ scroll: ScrollViewProxy) {
		Task {
			try? await Task.sleep(for: .seconds(0.4))
			withAnimation(Motion.snappy) { scroll.scrollTo(LayoutRow.scrollID, anchor: .center) }
		}
	}

	@ViewBuilder
	private func destination(_ route: SettingsRoute) -> some View {
		switch route {
		case .account: AccountScreen()
		case .profile: ProfileScreen()
		case .password: PasswordScreen()
		case .deleteAccount: DeleteAccountScreen()
		case .devices: DevicesScreen()
		case .freezeTime: FreezeTimeScreen()
		case .eventTypes: EventTypesScreen()
		case .timerFont: TimerFontScreen()
		case .importExport: ImportExportScreen()
		case .acknowledgements: AcknowledgementsScreen()
		}
	}
}
