import SwiftUI

struct SettingsSection<Content: View>: View {
	var title: String?
	var footer: String?
	@ViewBuilder let content: Content

	var body: some View {
		Section {
			content
				.listRowBackground(Palette.surface)
				.listRowSeparatorTint(Palette.line)
		} header: {
			if let title {
				Text(title)
					.font(.title3.weight(.semibold))
					.foregroundStyle(Palette.text)
					.textCase(nil)
			}
		} footer: {
			if let footer {
				Text(footer).foregroundStyle(Palette.secondaryText)
			}
		}
	}
}
