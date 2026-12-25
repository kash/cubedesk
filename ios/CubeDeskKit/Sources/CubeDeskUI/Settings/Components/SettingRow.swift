import SwiftUI

struct SettingRow<Trailing: View>: View {
	private let title: String
	private let detail: String?
	private let trailing: Trailing

	init(_ title: String, detail: String? = nil, @ViewBuilder trailing: () -> Trailing = { EmptyView() }) {
		self.title = title
		self.detail = detail
		self.trailing = trailing()
	}

	var body: some View {
		AdaptiveRow {
			SettingLabel(title, detail: detail)
		} trailing: {
			trailing
		}
		.settingRow()
	}
}

struct SettingLink: View {
	private let title: String
	private let value: String
	private let route: SettingsRoute

	init(_ title: String, value: String = "", route: SettingsRoute) {
		self.title = title
		self.value = value
		self.route = route
	}

	var body: some View {
		NavigationLink(value: route) {
			SettingRow(title) { if !value.isEmpty { Text(value).settingValue() } }
		}
		.buttonStyle(PressFadeStyle())
	}
}

extension View {
	func settingRow() -> some View {
		padding(.vertical, Spacing.m)
			.frame(minHeight: 50)
			.contentShape(.rect)
	}

	func settingValue() -> some View {
		font(.subheadline.monospacedDigit())
			.foregroundStyle(Palette.secondaryText)
			.multilineTextAlignment(.trailing)
			.contentTransition(.numericText())
	}
}
