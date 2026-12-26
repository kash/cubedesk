import SwiftUI

struct Hairline: View {
	var body: some View {
		Rectangle()
			.fill(Palette.line)
			.frame(height: 1)
			.accessibilityHidden(true)
	}
}
