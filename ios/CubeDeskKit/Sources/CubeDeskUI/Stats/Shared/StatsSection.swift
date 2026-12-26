import SwiftUI

struct StatsSection<Accessory: View, Content: View>: View {
	let title: String
	var isPlain = false
	@ViewBuilder let accessory: Accessory
	@ViewBuilder let content: Content
	@Environment(\.dynamicTypeSize) private var typeSize

	var body: some View {
		let heading = typeSize.isAccessibilitySize
			? AnyLayout(VStackLayout(alignment: .leading, spacing: Spacing.xs))
			: AnyLayout(HStackLayout(alignment: .firstTextBaseline, spacing: Spacing.m))
		let stack = VStack(alignment: .leading, spacing: Spacing.m) {
			heading {
				Text(title)
					.font(.system(.body, weight: .semibold))
					.foregroundStyle(Palette.text)
					.accessibilityAddTraits(.isHeader)
				if !typeSize.isAccessibilitySize { Spacer(minLength: 0) }
				accessory
			}
			content
		}
		.frame(maxWidth: .infinity, alignment: .leading)
		if isPlain {
			stack.padding(.top, Spacing.l)
		} else {
			stack.padding(Spacing.l).panel()
		}
	}
}

extension StatsSection where Accessory == EmptyView {
	init(_ title: String, isPlain: Bool = false, @ViewBuilder content: () -> Content) {
		self.init(title: title, isPlain: isPlain, accessory: { EmptyView() }, content: content)
	}
}
