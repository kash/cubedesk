import SwiftUI

struct AcknowledgementsScreen: View {
	var body: some View {
		SettingsPage("Acknowledgements", subtitle: "CubeDesk stands on the work of these people.") {
			SettingsGroup("Software") { rows(Acknowledgement.software) }
			SettingsGroup("Timer fonts") { rows(Acknowledgement.fonts) }
				.padding(.top, Spacing.l)
		}
	}

	private func rows(_ items: [Acknowledgement]) -> some View {
		ForEach(items) { item in
			NavigationLink {
				LicenseScreen(item: item)
			} label: {
				SettingRow(item.name, detail: item.use.isEmpty ? nil : "\(item.author). \(item.use)")
			}
			.buttonStyle(PressFadeStyle())
		}
	}
}

private struct LicenseScreen: View {
	let item: Acknowledgement

	var body: some View {
		SettingsPage(item.name, subtitle: item.author) {
			Link(item.url.absoluteString.replacing("https://", with: ""), destination: item.url)
				.font(.system(.subheadline, weight: .medium))
				.foregroundStyle(Palette.text)
				.underline()
			Text(item.license)
				.font(.footnote)
				.foregroundStyle(Palette.secondaryText)
				.textSelection(.enabled)
		}
	}
}
