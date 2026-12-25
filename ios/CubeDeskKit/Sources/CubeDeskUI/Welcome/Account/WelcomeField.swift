import SwiftUI

struct WelcomeField: View {
	enum Kind {
		case email, loginEmail, username, password, newPassword, code
	}

	let title: String
	@Binding var text: String
	let kind: Kind
	var hasError = false
	var submitLabel = SubmitLabel.next
	var showsTitle = true
	@FocusState private var isFocused: Bool

	var body: some View {
		HStack(spacing: Spacing.m) {
			input
				.focused($isFocused)
				.submitLabel(submitLabel)
				.font(.system(.title3, weight: .medium))
				.foregroundStyle(Palette.text)
				.tint(Palette.white)
				.textFieldStyle(.plain)
			if showsTitle, !text.isEmpty {
				Text(title)
					.font(.system(.subheadline, weight: .medium))
					.foregroundStyle(Palette.secondaryText)
					.fixedSize()
					.transition(.opacity)
					.accessibilityHidden(true)
			}
		}
		.frame(minHeight: 58)
		.overlay(alignment: .bottom) { rule }
		.contentShape(.rect)
		.onTapGesture { isFocused = true }
		.animation(Motion.fade, value: text.isEmpty)
		.accessibilityLabel(title)
	}

	private var rule: some View {
		ZStack {
			Rectangle()
				.fill(Palette.white.opacity(0.16))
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

	private var prompt: Text {
		Text(title).foregroundStyle(Palette.secondaryText)
	}

	@ViewBuilder
	private var input: some View {
		switch kind {
		case .password, .newPassword:
			SecureField(title, text: $text, prompt: prompt).modifier(FieldTraits(kind: kind))
		default:
			TextField(title, text: $text, prompt: prompt).modifier(FieldTraits(kind: kind))
		}
	}
}

private struct FieldTraits: ViewModifier {
	let kind: WelcomeField.Kind

	func body(content: Content) -> some View {
		content
			.textContentType(contentType)
			.keyboardType(keyboard)
			.textInputAutocapitalization(.never)
			.autocorrectionDisabled()
	}

	private var contentType: UITextContentType {
		switch kind {
		case .email, .loginEmail: .username
		case .username: .nickname
		case .password: .password
		case .newPassword: .newPassword
		case .code: .oneTimeCode
		}
	}

	private var keyboard: UIKeyboardType {
		switch kind {
		case .email, .loginEmail: .emailAddress
		default: .asciiCapable
		}
	}
}
