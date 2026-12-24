import SwiftUI

struct FittingScroll<Content: View>: View {
	@ViewBuilder let content: Content
	@State private var contentHeight: CGFloat?

	var body: some View {
		ScrollView {
			content.onGeometryChange(for: CGFloat.self, of: \.size.height) { contentHeight = $0 }
		}
		.scrollBounceBehavior(.basedOnSize)
		.scrollIndicators(.hidden)
		.scrollClipDisabled()
		.frame(maxHeight: contentHeight)
	}
}
