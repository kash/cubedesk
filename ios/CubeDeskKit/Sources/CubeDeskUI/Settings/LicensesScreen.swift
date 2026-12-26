import SwiftUI

struct LicensesScreen: View {
	var body: some View {
		SettingsPage("Licenses", subtitle: "Open source software and fonts in CubeDesk.") {
			SettingsGroup("Software") { rows(Acknowledgement.software) }
			SettingsGroup("Timer fonts") { rows(Acknowledgement.fonts) }
				.padding(.top, Spacing.l)
		}
	}

	private func rows(_ items: [Acknowledgement]) -> some View {
		ForEach(items) { item in
			NavigationLink {
				LicenseText(item: item)
			} label: {
				SettingRow(item.name, detail: item.use.isEmpty ? nil : "\(item.author). \(item.use)")
			}
			.buttonStyle(PressFadeStyle())
		}
	}
}

private struct LicenseText: View {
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
