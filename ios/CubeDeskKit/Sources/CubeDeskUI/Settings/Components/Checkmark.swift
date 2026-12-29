import SwiftUI

struct Checkmark: View {
	let isShown: Bool

	var body: some View {
		Image(systemName: "checkmark")
			.font(.system(size: 13, weight: .medium))
			.foregroundStyle(Palette.text)
			.opacity(isShown ? 1 : 0)
			.accessibilityHidden(true)
	}
}
