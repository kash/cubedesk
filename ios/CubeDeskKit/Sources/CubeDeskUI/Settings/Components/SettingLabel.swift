import SwiftUI

struct SettingLabel: View {
	let title: String
	var detail: String?

	init(_ title: String, detail: String? = nil) {
		self.title = title
		self.detail = detail
	}

	var body: some View {
		VStack(alignment: .leading, spacing: 2) {
			Text(title)
				.font(.system(.body, weight: .medium))
				.foregroundStyle(Palette.text)
			if let detail {
				Text(detail)
					.font(.subheadline)
					.foregroundStyle(Palette.secondaryText)
					.contentTransition(.opacity)
			}
		}
		.multilineTextAlignment(.leading)
		.fixedSize(horizontal: false, vertical: true)
	}
}
