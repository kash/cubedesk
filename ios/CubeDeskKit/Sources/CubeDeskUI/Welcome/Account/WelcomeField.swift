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
	@FocusState private var isFocused: Bool

	var body: some View {
		input
			.focused($isFocused)
			.submitLabel(submitLabel)
			.font(.system(.body))
			.foregroundStyle(Palette.text)
			.tint(Palette.white)
			.textFieldStyle(.plain)
			.multilineTextAlignment(.leading)
			.padding(.horizontal, Spacing.l)
			.frame(minHeight: ControlHeight.regular)
			.background(Palette.canvas, in: .rect(cornerRadius: Radius.field, style: .continuous))
			.outlined(radius: Radius.field, color: border)
			.onTapGesture { isFocused = true }
			.animation(Motion.fade, value: isFocused)
			.animation(Motion.fade, value: hasError)
			.accessibilityLabel(title)
	}

	private var border: Color {
		if hasError { return Palette.danger }
		return isFocused ? Palette.white.opacity(0.55) : Palette.border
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
		case .password, .newPassword: .default
		default: .asciiCapable
		}
	}
}
