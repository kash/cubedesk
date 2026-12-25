import SwiftUI

struct ChoiceMenu<Value: Hashable>: View {
	let title: String
	let options: [Value]
	@Binding var selection: Value
	let name: (Value) -> String

	var body: some View {
		if options.count > 1 {
			Menu {
				Picker(title, selection: $selection) {
					ForEach(options, id: \.self) { Text(name($0)).tag($0) }
				}
			} label: {
				HStack(spacing: 5) {
					label
					Image(systemName: "chevron.down")
						.font(.system(size: 9, weight: .heavy))
						.foregroundStyle(Palette.tertiaryText)
				}
				.contentShape(.rect.inset(by: -14))
			}
			.buttonStyle(PressFadeStyle())
			.accessibilityLabel(title)
			.accessibilityValue(name(selection))
		} else {
			label
		}
	}

	private var label: some View {
		Text(name(selection))
			.font(.system(.subheadline, weight: .medium))
			.foregroundStyle(Palette.secondaryText)
			.lineLimit(1)
	}
}
