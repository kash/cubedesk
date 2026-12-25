import SwiftUI

struct StatColorPicker: View {
	@Binding var selection: String

	var body: some View {
		LazyVGrid(columns: [GridItem(.adaptive(minimum: 44), spacing: 0)], spacing: 0) {
			ForEach(StatColor.names, id: \.self) { name in
				Button { selection = name } label: {
					Circle()
						.fill(StatColor.color(name))
						.frame(width: 26, height: 26)
						.padding(4)
						.overlay { Circle().stroke(Palette.white, lineWidth: 2).opacity(name == selection ? 1 : 0) }
						.frame(width: ControlHeight.compact, height: ControlHeight.compact)
						.contentShape(.rect)
				}
				.buttonStyle(.plain)
				.accessibilityLabel(name.capitalized)
				.accessibilityAddTraits(name == selection ? .isSelected : [])
			}
		}
	}
}
