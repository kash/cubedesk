import SwiftUI

struct DetailSection<Content: View, Accessory: View>: View {
	let title: String
	@ViewBuilder let accessory: Accessory
	@ViewBuilder let content: Content

	var body: some View {
		VStack(alignment: .leading, spacing: Spacing.m) {
			HStack {
				Text(title)
					.font(.system(.body, weight: .semibold))
					.foregroundStyle(Palette.text)
					.accessibilityAddTraits(.isHeader)
				Spacer()
				accessory
			}
			content
		}
		.frame(maxWidth: .infinity, alignment: .leading)
	}
}

extension DetailSection where Accessory == EmptyView {
	init(_ title: String, @ViewBuilder content: () -> Content) {
		self.init(title: title, accessory: { EmptyView() }, content: content)
	}
}
