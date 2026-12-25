import SwiftUI

struct ScrambleEditor: View {
	let typeID: String
	let save: (String) -> Void
	@State private var text: String
	@FocusState private var isFocused: Bool
	@Environment(\.dismiss) private var dismiss
	@Environment(\.verticalSizeClass) private var verticalSizeClass

	init(scramble: String, typeID: String, save: @escaping (String) -> Void) {
		self.typeID = typeID
		self.save = save
		_text = State(initialValue: scramble)
	}

	var body: some View {
		NavigationStack {
			Group {
				if verticalSizeClass == .compact {
					HStack(spacing: Spacing.xl) {
						field
						puzzle
					}
				} else {
					VStack(spacing: Spacing.xl) {
						field
						puzzle
						Spacer(minLength: 0)
					}
				}
			}
			.padding(.horizontal, Spacing.margin)
			.padding(.top, Spacing.s)
			.padding(.bottom, Spacing.l)
			.frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
			.background { Backdrop() }
			.navigationTitle("Edit scramble")
			.navigationBarTitleDisplayMode(.inline)
			.toolbar {
				ToolbarItem(placement: .cancellationAction) {
					Button("Cancel", systemImage: "xmark") { dismiss() }
				}
				ToolbarItem(placement: .confirmationAction) {
					Button("Save", systemImage: "checkmark") {
						save(scramble)
						dismiss()
					}
				}
			}
		}
		.presentationBackground(Palette.canvas)
		.onAppear { isFocused = true }
	}

	private var scramble: String {
		text.split(whereSeparator: \.isWhitespace).joined(separator: " ").replacing("\u{2019}", with: "'")
	}

	private var field: some View {
		TextField("Scramble", text: $text, axis: .vertical)
			.font(.system(.title2, weight: .semibold).width(.condensed))
			.lineSpacing(6)
			.lineLimit(2...6)
			.autocorrectionDisabled()
			.textInputAutocapitalization(.never)
			.keyboardType(.asciiCapable)
			.focused($isFocused)
			.padding(Spacing.l + 2)
			.panel()
	}

	private var puzzle: some View {
		ScramblePuzzle(scramble: scramble, typeID: typeID)
			.frame(maxWidth: .infinity, minHeight: 90, maxHeight: 200)
	}
}
