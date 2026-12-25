import SwiftUI

struct ScrambleFit<Content: View>: View {
	let sizes: [CGFloat]
	@ViewBuilder let content: (CGFloat) -> Content

	var body: some View {
		ViewThatFits(in: .vertical) {
			ForEach(sizes, id: \.self) { size in
				content(size).fixedSize(horizontal: false, vertical: true)
			}
			content(sizes.last ?? 12).minimumScaleFactor(0.5)
		}
	}
}
