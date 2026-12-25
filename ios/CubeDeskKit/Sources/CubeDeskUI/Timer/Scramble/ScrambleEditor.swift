import SwiftUI

struct ScrambleEditor: View {
	private static let uppercaseTypes: Set<String> = ["222", "333", "333bl", "skewb"]

	let typeID: String
	let font: TimerFont
	let save: (String) -> Void
	@State private var text: String
	@FocusState private var isFocused: Bool
	@Environment(\.dismiss) private var dismiss
	@Environment(\.verticalSizeClass) private var verticalSizeClass

	init(scramble: String, typeID: String, font: TimerFont, save: @escaping (String) -> Void) {
		self.typeID = typeID
		self.font = font
		self.save = save
		_text = State(initialValue: scramble)
	}

	var body: some View {
		SheetPage("Edit scramble") {
			ScrollView {
				let layout = verticalSizeClass == .compact
					? AnyLayout(HStackLayout(alignment: .top, spacing: Spacing.xl)) : AnyLayout(VStackLayout(spacing: Spacing.xl))
				layout {
					field
					if ScramblePuzzle.supports(typeID) {
						ScramblePuzzle(scramble: scramble, typeID: typeID)
							.padding(Spacing.l)
							.frame(height: verticalSizeClass == .compact ? 126 : 220)
							.panel()
					}
				}
				.padding(.horizontal, Spacing.margin)
				.padding(.top, Spacing.l)
				.padding(.bottom, Spacing.l)
			}
			.scrollBounceBehavior(.basedOnSize)
		} actions: {
			Button("Save") {
				save(scramble)
				dismiss()
			}
			.buttonStyle(.outline)
			IconButton("Cancel", systemImage: "xmark") { dismiss() }
		}
		.onAppear { isFocused = true }
	}

	private var scramble: String {
		text.split(whereSeparator: \.isWhitespace).joined(separator: " ").replacing("\u{2019}", with: "'")
	}

	private var field: some View {
		TextField("Type a scramble", text: $text, axis: .vertical)
			.font(font.font(size: 19, weight: .medium, relativeTo: .title3))
			.lineSpacing(9)
			.multilineTextAlignment(.center)
			.foregroundStyle(Palette.text)
			.tint(Palette.white)
			.autocorrectionDisabled()
			.textInputAutocapitalization(Self.uppercaseTypes.contains(typeID) ? .characters : .never)
			.keyboardType(.asciiCapable)
			.focused($isFocused)
			.frame(maxWidth: .infinity, minHeight: 60)
			.accessibilityLabel("Scramble")
	}
}
