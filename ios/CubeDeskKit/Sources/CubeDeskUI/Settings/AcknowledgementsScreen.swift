import SwiftUI

struct AcknowledgementsScreen: View {
	var body: some View {
		List {
			SettingsSection(title: "Software") { rows(Acknowledgement.software) }
			SettingsSection(title: "Fonts") { rows(Acknowledgement.fonts) }
		}
		.settingsList()
		.inlineTitle("Acknowledgements")
	}

	private func rows(_ items: [Acknowledgement]) -> some View {
		ForEach(items) { item in
			NavigationLink {
				LicenseScreen(item: item)
			} label: {
				SettingLabel(item.name, detail: item.use.isEmpty ? nil : "\(item.author). \(item.use)")
			}
		}
	}
}

private struct LicenseScreen: View {
	let item: Acknowledgement

	var body: some View {
		ScrollView {
			VStack(alignment: .leading, spacing: Spacing.xl) {
				Link(item.url.absoluteString, destination: item.url)
					.foregroundStyle(Palette.text)
				Text(item.license)
					.foregroundStyle(Palette.secondaryText)
					.textSelection(.enabled)
			}
			.font(.footnote)
			.frame(maxWidth: 560, alignment: .leading)
			.frame(maxWidth: .infinity)
			.padding(Spacing.xl)
		}
		.background(Palette.canvas)
		.inlineTitle(item.name)
	}
}
