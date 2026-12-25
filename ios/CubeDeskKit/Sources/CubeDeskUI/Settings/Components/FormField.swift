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
			.font(.system(.title3, weight: .medium))
			.foregroundStyle(Palette.text)
			.tint(Palette.white)
			.frame(minHeight: 58)
			.overlay(alignment: .bottom) { rule }
			.contentShape(.rect)
			.onTapGesture { isFocused = true }
	}

	private var rule: some View {
		ZStack {
			Rectangle()
				.fill(Palette.pressed)
				.frame(height: 1)
			Rectangle()
				.fill(hasError ? Palette.danger : Palette.white)
				.frame(height: 2)
				.scaleEffect(x: isFocused || hasError ? 1 : 0, anchor: .leading)
				.animation(Motion.snappy, value: isFocused)
				.animation(Motion.snappy, value: hasError)
		}
		.frame(height: 2)
	}
}
