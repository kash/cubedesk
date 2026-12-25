import SwiftUI

struct StatsSection<Accessory: View, Content: View>: View {
	let title: String
	@ViewBuilder let accessory: Accessory
	@ViewBuilder let content: Content

	var body: some View {
		VStack(alignment: .leading, spacing: Spacing.l) {
			HStack(alignment: .firstTextBaseline, spacing: Spacing.m) {
				Text(title)
					.font(.system(size: 20, weight: .bold))
					.foregroundStyle(Palette.text)
					.accessibilityAddTraits(.isHeader)
				Spacer(minLength: 0)
				accessory
			}
			content
		}
		.frame(maxWidth: .infinity, alignment: .leading)
	}
}

extension StatsSection where Accessory == EmptyView {
	init(_ title: String, @ViewBuilder content: () -> Content) {
		self.init(title: title, accessory: { EmptyView() }, content: content)
	}
}
