import SwiftUI

struct PressableStyle: ButtonStyle {
	func makeBody(configuration: Configuration) -> some View {
		configuration.label
			.opacity(configuration.isPressed ? 0.6 : 1)
			.animation(Motion.press, value: configuration.isPressed)
	}
}
