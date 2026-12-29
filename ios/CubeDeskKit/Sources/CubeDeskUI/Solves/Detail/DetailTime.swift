import SwiftUI

struct DetailTime: View {
	private static let size: CGFloat = 56

	let text: String
	let font: TimerFont
	let color: Color

	var body: some View {
		TimeStrip(content: .text(text), font: font, color: color, maximumSize: Self.size, leading: true)
			.frame(height: 48)
			.accessibilityElement()
			.accessibilityLabel("Time, \(text)")
	}
}
