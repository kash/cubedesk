import SwiftUI

struct KeypadButton<Content: View>: View {
	enum Style: Equatable {
		case plain, quiet, primary
		case tinted(Color)
	}

	let label: String
	let style: Style
	let action: () -> Void
	@ViewBuilder let content: Content
	@State private var isPressed = false
	@GestureState private var isTouched = false

	var body: some View {
		content
			.foregroundStyle(foreground)
			.frame(maxWidth: .infinity, maxHeight: .infinity)
			.background(background, in: .rect(cornerRadius: Radius.field, style: .continuous))
			.contentShape(.rect.inset(by: -4))
			.scaleEffect(isPressed ? 0.96 : 1)
			.animation(isPressed ? nil : Motion.press, value: isPressed)
			.gesture(press)
			.onChange(of: isTouched) { if !isTouched { isPressed = false } }
			.accessibilityElement()
			.accessibilityLabel(label)
			.accessibilityAddTraits(.isButton)
			.accessibilityAction(.default, action)
	}

	private var press: some Gesture {
		DragGesture(minimumDistance: 0)
			.updating($isTouched) { _, isTouched, _ in isTouched = true }
			.onChanged { _ in
				guard !isPressed else { return }
				isPressed = true
				Haptics.shared.turnTick(strength: 0.4)
				action()
			}
			.onEnded { _ in isPressed = false }
	}

	private var foreground: Color {
		switch style {
		case .plain: Palette.text
		case .quiet: Palette.text
		case .primary: Palette.onAccent
		case .tinted(let color): color
		}
	}

	private var background: Color {
		switch style {
		case .plain: isPressed ? Palette.pressed : .clear
		case .quiet: isPressed ? Palette.pressed : Palette.surface
		case .primary: isPressed ? Palette.secondaryText : Palette.white
		case .tinted(let color): color.opacity(0.18)
		}
	}
}
