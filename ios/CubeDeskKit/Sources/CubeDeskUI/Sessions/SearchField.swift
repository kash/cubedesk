import SwiftUI

struct SearchField: View {
	let prompt: String
	@Binding var text: String

	var body: some View {
		HStack(spacing: Spacing.s) {
			Image(systemName: "magnifyingglass")
				.font(.system(size: 15, weight: .medium))
				.foregroundStyle(Palette.secondaryText)
			TextField(prompt, text: $text, prompt: Text(prompt).foregroundStyle(Palette.secondaryText))
				.font(.system(.body))
				.autocorrectionDisabled()
				.submitLabel(.search)
			if !text.isEmpty {
				Button("Clear", systemImage: "xmark.circle.fill") { text = "" }
					.labelStyle(.iconOnly)
					.foregroundStyle(Palette.secondaryText)
					.buttonStyle(PressFadeStyle())
			}
		}
		.padding(.horizontal, Spacing.m)
		.frame(minHeight: ControlHeight.compact)
		.outlined()
	}
}
