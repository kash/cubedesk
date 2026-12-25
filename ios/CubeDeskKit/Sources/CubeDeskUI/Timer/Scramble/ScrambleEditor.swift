import SwiftUI

struct ScrambleEditor: View {
	let model: TimerModel
	@State private var text = ""
	@FocusState private var isFocused: Bool
	@Environment(\.dismiss) private var dismiss

	var body: some View {
		NavigationStack {
			VStack(spacing: Spacing.l) {
				TextField("Scramble", text: $text, axis: .vertical)
					.font(model.font.font(size: 20, relativeTo: .title3))
					.lineLimit(2...8)
					.multilineTextAlignment(.center)
					.autocorrectionDisabled()
					.textInputAutocapitalization(.never)
					.keyboardType(.asciiCapable)
					.focused($isFocused)
					.padding(Spacing.l)
					.background(Palette.surface, in: .rect(cornerRadius: Radius.card, style: .continuous))
				ScrambleDrawingView(scramble: text, scrambleTypeID: model.scramble.typeID)
					.frame(maxHeight: 150)
				Spacer(minLength: 0)
			}
			.padding(Spacing.l)
			.navigationTitle("Edit scramble")
			.navigationBarTitleDisplayMode(.inline)
			.toolbar {
				ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } }
				ToolbarItem(placement: .confirmationAction) { Button("Done", action: save) }
			}
		}
		.onAppear {
			text = model.scramble.text
			isFocused = true
		}
	}

	private func save() {
		model.scramble.edit(text)
		dismiss()
	}
}
