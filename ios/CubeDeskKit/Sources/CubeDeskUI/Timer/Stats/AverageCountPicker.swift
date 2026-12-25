import CubeDeskCore
import SwiftUI

struct AverageCountPicker: View {
	@Binding var count: Int
	@State private var custom = ""

	var body: some View {
		Form {
			Section {
				choice("All solves", 0)
				ForEach(QuickStatBlock.averageCountPresets, id: \.self) { choice("Average of \(CountText.number($0))", $0) }
			}
			.listRowBackground(Palette.surface)
			Section {
				TextField("Another number", text: $custom)
					.keyboardType(.numberPad)
					.onChange(of: custom) {
						if let number = Int(custom), QuickStatBlock.averageCountRange.contains(number) { count = number }
					}
			} footer: {
				Text("From 3 to 10,000 solves")
			}
			.listRowBackground(Palette.surface)
		}
		.scrollContentBackground(.hidden)
		.navigationTitle("Solves")
		.navigationBarTitleDisplayMode(.inline)
		.onAppear {
			if count > 0, !QuickStatBlock.averageCountPresets.contains(count) { custom = "\(count)" }
		}
	}

	private func choice(_ title: String, _ value: Int) -> some View {
		Button {
			custom = ""
			count = value
		} label: {
			HStack {
				Text(title).foregroundStyle(Palette.text)
				Spacer()
				if value == count { Image(systemName: "checkmark").fontWeight(.semibold).foregroundStyle(Palette.text) }
			}
		}
		.accessibilityAddTraits(value == count ? .isSelected : [])
	}
}
