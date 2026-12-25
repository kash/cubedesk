import SwiftUI

struct StatColorPicker: View {
	@Binding var selection: String

	var body: some View {
		LazyVGrid(columns: [GridItem(.adaptive(minimum: 40), spacing: 0)], alignment: .leading, spacing: 0) {
			ForEach(StatColor.names, id: \.self) { name in
				Button {
					Haptics.shared.select()
					selection = name
				} label: {
					Circle()
						.fill(StatColor.color(name))
						.frame(width: 20, height: 20)
						.padding(4)
						.overlay { Circle().strokeBorder(Palette.white, lineWidth: 1.5).opacity(name == selection ? 1 : 0) }
						.frame(maxWidth: .infinity, minHeight: ControlHeight.compact)
						.contentShape(.rect)
				}
				.buttonStyle(PressFadeStyle())
				.accessibilityLabel(name == "text" ? "Default color" : name.capitalized)
				.accessibilityAddTraits(name == selection ? .isSelected : [])
			}
		}
	}
}
