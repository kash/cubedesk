import SwiftUI

struct LabeledField: View {
	let title: String
	@Binding var text: String
	let kind: WelcomeField.Kind
	var hasError = false
	var submitLabel = SubmitLabel.next

	var body: some View {
		VStack(alignment: .leading, spacing: Spacing.s) {
			Text(title)
				.font(.system(.subheadline, weight: .medium))
				.foregroundStyle(Palette.secondaryText)
				.accessibilityHidden(true)
			WelcomeField(title: title, text: $text, kind: kind, hasError: hasError, submitLabel: submitLabel, showsTitle: false)
		}
	}
}
