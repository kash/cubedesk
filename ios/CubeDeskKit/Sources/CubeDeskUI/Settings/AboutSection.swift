import SwiftUI

struct AboutSection: View {
	private static let website = URL(string: "https://www.cubedesk.io")!
	private static let discord = URL(string: "https://discord.gg/wdVbhDnsQV")!
	private static let email = URL(string: "mailto:kash@cubedesk.io")!
	private static let terms = URL(string: "https://www.cubedesk.io/terms")!
	private static let privacy = URL(string: "https://www.cubedesk.io/privacy")!

	var body: some View {
		SettingsSection(title: "About") {
			link("Website", to: Self.website)
			link("Discord", to: Self.discord)
			link("Email us", to: Self.email)
			link("Terms", to: Self.terms)
			link("Privacy", to: Self.privacy)
			NavigationLink(value: SettingsRoute.acknowledgements) { SettingLabel("Acknowledgements") }
		}
		Section {
			VStack(spacing: Spacing.s) {
				Lockup()
					.fill(Palette.tertiaryText)
					.aspectRatio(Lockup.aspectRatio, contentMode: .fit)
					.frame(height: 20)
				Text("Version \(version)")
					.font(.footnote.monospacedDigit())
					.foregroundStyle(Palette.tertiaryText)
			}
			.frame(maxWidth: .infinity)
			.padding(.vertical, Spacing.m)
			.listRowBackground(Color.clear)
			.accessibilityElement(children: .ignore)
			.accessibilityLabel("CubeDesk version \(version)")
		}
	}

	private func link(_ title: String, to url: URL) -> some View {
		Link(destination: url) {
			HStack {
				SettingLabel(title)
				Spacer()
				Image(systemName: "arrow.up.right")
					.font(.footnote.weight(.semibold))
					.foregroundStyle(Palette.tertiaryText)
			}
		}
	}

	private var version: String {
		Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "1.0"
	}
}
