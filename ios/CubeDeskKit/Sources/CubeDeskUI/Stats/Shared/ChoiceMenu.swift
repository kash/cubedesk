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
				PickerLabel(name(selection)).contentShape(.rect.inset(by: -14))
			}
			.buttonStyle(PressFadeStyle())
			.font(.system(.subheadline))
			.foregroundStyle(Palette.secondaryText)
			.accessibilityLabel(title)
			.accessibilityValue(name(selection))
		} else {
			Text(name(selection))
				.font(.system(.subheadline))
				.foregroundStyle(Palette.secondaryText)
				.lineLimit(1)
		}
	}
}
