import SwiftUI

struct AboutGroup: View {
	private static let website = URL(string: "https://www.cubedesk.io")!
	private static let discord = URL(string: "https://discord.gg/wdVbhDnsQV")!
	private static let email = URL(string: "mailto:kash@cubedesk.io")!

	var body: some View {
		SettingsGroup("More") {
			SettingLink("Import and export", route: .importExport)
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
		VStack(spacing: Spacing.s) {
			VStack(spacing: Spacing.s) {
				Lockup()
					.fill(Palette.text)
					.aspectRatio(Lockup.aspectRatio, contentMode: .fit)
					.frame(height: 20)
				Text("v\(version)")
					.font(.footnote.monospacedDigit())
					.foregroundStyle(Palette.tertiaryText)
			}
			.accessibilityElement(children: .ignore)
			.accessibilityLabel("CubeDesk version \(version)")
			HStack(spacing: Spacing.l) {
				Link(destination: Self.terms) { label("Terms") }
				Link(destination: Self.privacy) { label("Privacy") }
				NavigationLink(value: SettingsRoute.licenses) { label("Licenses") }
			}
			.font(.footnote)
			.foregroundStyle(Palette.secondaryText)
			.buttonStyle(PressFadeStyle())
		}
		.frame(maxWidth: .infinity)
		.padding(.top, Spacing.s)
	}

	private func label(_ title: String) -> some View {
		Text(title)
			.fixedSize()
			.frame(minHeight: ControlHeight.compact)
			.contentShape(.rect.inset(by: -6))
	}

	private var version: String {
		Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "1.0"
	}
}
