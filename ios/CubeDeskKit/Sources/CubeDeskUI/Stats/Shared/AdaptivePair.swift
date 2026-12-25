import SwiftUI

struct AdaptivePair<First: View, Second: View>: View {
	@ViewBuilder let first: First
	@ViewBuilder let second: Second
	@Environment(\.dynamicTypeSize) private var typeSize

	var body: some View {
		let layout =
			typeSize.isAccessibilitySize
			? AnyLayout(VStackLayout(alignment: .leading, spacing: Spacing.l))
			: AnyLayout(HStackLayout(alignment: .top, spacing: Spacing.l))
		layout {
			first
			second
		}
	}
}
