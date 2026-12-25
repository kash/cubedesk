import SwiftUI

struct FormField: View {
	private let title: String
	private let hasError: Bool
	@Binding private var text: String
	@FocusState private var isFocused: Bool

	init(_ title: String, text: Binding<String>, hasError: Bool = false) {
		self.title = title
		self.hasError = hasError
		_text = text
	}

	var body: some View {
		TextField(title, text: $text, prompt: Text(title).foregroundStyle(Palette.secondaryText))
			.focused($isFocused)
			.foregroundStyle(Palette.text)
			.tint(Palette.white)
			.padding(.horizontal, Spacing.l)
			.frame(minHeight: ControlHeight.regular)
			.outlined(radius: Radius.field, color: hasError ? Palette.danger : isFocused ? Palette.white.opacity(0.55) : Palette.border)
			.onTapGesture { isFocused = true }
			.animation(Motion.fade, value: isFocused)
			.animation(Motion.fade, value: hasError)
	}
}
