import SwiftUI

struct AdaptiveRow<Leading: View, Trailing: View>: View {
	@ViewBuilder let leading: Leading
	@ViewBuilder let trailing: Trailing
	@Environment(\.dynamicTypeSize) private var dynamicTypeSize

	var body: some View {
		let layout = dynamicTypeSize.isAccessibilitySize
			? AnyLayout(VStackLayout(alignment: .leading, spacing: Spacing.s)) : AnyLayout(HStackLayout(spacing: Spacing.m))
		layout {
			leading.frame(maxWidth: .infinity, alignment: .leading)
			trailing
		}
	}
}
