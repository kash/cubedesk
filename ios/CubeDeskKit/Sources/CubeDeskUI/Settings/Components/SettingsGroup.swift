import SwiftUI

struct SettingsGroup<Content: View>: View {
	private let title: String?
	private let content: Content

	init(_ title: String? = nil, @ViewBuilder content: () -> Content) {
		self.title = title
		self.content = content()
	}

	var body: some View {
		VStack(alignment: .leading, spacing: 0) {
			if let title {
				Text(title)
					.font(.system(.body, weight: .semibold))
					.foregroundStyle(Palette.text)
					.accessibilityAddTraits(.isHeader)
					.padding(.bottom, Spacing.xs)
			}
			Group(subviews: content) { rows in
				ForEach(rows) { row in
					if row.id != rows.first?.id { Hairline() }
					row
				}
			}
		}
		.frame(maxWidth: .infinity, alignment: .leading)
	}
}
