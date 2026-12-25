import SwiftUI

struct DetailTime: View {
	private static let size: CGFloat = 64

	let text: String
	let font: TimerFont
	let color: Color

	var body: some View {
		TimeStrip(content: .text(text), font: font, color: color, maximumSize: Self.size)
			.frame(height: Self.size)
			.accessibilityElement()
			.accessibilityLabel("Time, \(text)")
	}
}
