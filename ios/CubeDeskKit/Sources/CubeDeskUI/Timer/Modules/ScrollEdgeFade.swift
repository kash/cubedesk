import SwiftUI

extension View {
	func scrollEdgeFade(_ length: CGFloat = 18) -> some View {
		contentMargins(.bottom, length, for: .scrollContent)
			.mask {
				VStack(spacing: 0) {
					Color.black
					LinearGradient(colors: [.black, .clear], startPoint: .top, endPoint: .bottom).frame(height: length)
				}
			}
	}
}
