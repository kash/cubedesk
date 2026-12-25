import SwiftUI

struct SettingsScreen: View {
	@Environment(AppModel.self) private var model
	@Environment(\.verticalSizeClass) private var verticalSizeClass
	@Environment(\.dynamicTypeSize) private var dynamicTypeSize
	@State private var path: [SettingsRoute] = []
	@State private var accountStep: AccountStep?

	var body: some View {
		NavigationStack(path: $path) {
			ScrollViewReader { scroll in
				ScrollView {
					groups
						.padding(.horizontal, Spacing.margin)
						.padding(.top, Spacing.s)
						.padding(.bottom, Spacing.xxl)
				}
				.onChange(of: model.settings.device.timerLayout) { keepLayoutVisible(scroll) }
			}
			.screenHeader { ScreenHeader("Settings") }
			.navigationDestination(for: SettingsRoute.self, destination: destination)
		}
		.sheet(item: $accountStep) { AccountSheet(step: $0) }
		.onChange(of: model.account.account?.id) { path = [] }
	}

	private var isWide: Bool { verticalSizeClass == .compact && !dynamicTypeSize.isAccessibilitySize }

	private var groups: some View {
		let layout = isWide
			? AnyLayout(HStackLayout(alignment: .top, spacing: Spacing.xxl + Spacing.l))
			: AnyLayout(VStackLayout(alignment: .leading, spacing: Spacing.xxl))
		return layout {
			VStack(alignment: .leading, spacing: Spacing.xxl) {
				AccountHeader { accountStep = $0 }
				TimerGroup()
			}
			VStack(alignment: .leading, spacing: Spacing.xxl) {
				LookGroup()
				EventsAndDevicesGroup()
				DataGroup()
				AboutGroup()
				SettingsColophon()
			}
		}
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
		case .holdTime: HoldTimeScreen()
		case .timerFont: TimerFontScreen()
		case .eventTypes: EventTypesScreen()
		case .devices: DevicesScreen()
		case .importExport: ImportExportScreen()
		case .acknowledgements: AcknowledgementsScreen()
		}
	}
}
