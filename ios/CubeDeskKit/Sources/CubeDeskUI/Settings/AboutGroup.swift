import SwiftUI

struct AboutGroup: View {
	private static let website = URL(string: "https://www.cubedesk.io")!
	private static let discord = URL(string: "https://discord.gg/wdVbhDnsQV")!
	private static let email = URL(string: "mailto:kash@cubedesk.io")!

	var body: some View {
		SettingsGroup("About") {
			link("Website", value: "cubedesk.io", to: Self.website)
			link("Discord", value: "Join the server", to: Self.discord)
			link("Email", value: "kash@cubedesk.io", to: Self.email)
		}
	}

	private func link(_ title: String, value: String, to url: URL) -> some View {
		Link(destination: url) {
			SettingRow(title) { Text(value).settingValue() }
		}
		.buttonStyle(PressFadeStyle())
	}
}

struct SettingsColophon: View {
	private static let terms = URL(string: "https://www.cubedesk.io/terms")!
	private static let privacy = URL(string: "https://www.cubedesk.io/privacy")!

	var body: some View {
		VStack(alignment: .leading, spacing: Spacing.s) {
			ViewThatFits(in: .horizontal) {
				HStack(spacing: Spacing.xl) { links }
				VStack(alignment: .leading, spacing: 0) { links }
			}
			.font(.system(.subheadline, weight: .medium))
			.foregroundStyle(Palette.secondaryText)
			.buttonStyle(PressFadeStyle())
			HStack(spacing: Spacing.m) {
				Lockup()
					.fill(Palette.secondaryText)
					.aspectRatio(Lockup.aspectRatio, contentMode: .fit)
					.frame(height: 18)
				Text(version)
					.numerals(20, relativeTo: .subheadline)
					.foregroundStyle(Palette.secondaryText)
			}
			.accessibilityElement(children: .ignore)
			.accessibilityLabel("CubeDesk version \(version)")
		}
		.frame(maxWidth: .infinity, alignment: .leading)
	}

	@ViewBuilder
	private var links: some View {
		Link(destination: Self.terms) { label("Terms") }
		Link(destination: Self.privacy) { label("Privacy") }
		NavigationLink(value: SettingsRoute.acknowledgements) { label("Acknowledgements") }
	}

	private func label(_ title: String) -> some View {
		Text(title)
			.fixedSize()
			.frame(minHeight: ControlHeight.compact)
			.contentShape(.rect)
	}

	private var version: String {
		Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "1.0"
	}
}
