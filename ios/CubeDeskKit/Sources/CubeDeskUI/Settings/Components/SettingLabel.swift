import SwiftUI

struct SettingLabel: View {
	let title: String
	var detail: String?

	init(_ title: String, detail: String? = nil) {
		self.title = title
		self.detail = detail
	}

	var body: some View {
		VStack(alignment: .leading, spacing: 3) {
			Text(title).foregroundStyle(Palette.text)
			if let detail {
				Text(detail)
					.font(.footnote)
					.foregroundStyle(Palette.secondaryText)
			}
		}
		.fixedSize(horizontal: false, vertical: true)
		.padding(.vertical, detail == nil ? 0 : 2)
	}
}
