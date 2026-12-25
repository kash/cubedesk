import CubeDeskCore
import SwiftUI

struct AverageCountPicker: View {
	@Binding var count: Int
	@State private var isEnteringCount = false
	@State private var entry = ""

	var body: some View {
		Menu {
			Picker("Solves", selection: $count) {
				Text("All solves").tag(0)
				ForEach(counts, id: \.self) { Text(CountText.number($0)).tag($0) }
			}
			Button("Another number", systemImage: "number") {
				entry = ""
				isEnteringCount = true
			}
		} label: {
			PickerLabel(count == 0 ? "All solves" : CountText.number(count))
		}
		.buttonStyle(.outline)
		.accessibilityLabel(count == 0 ? "All solves" : "Average of \(count)")
		.alert("Number of solves", isPresented: $isEnteringCount) {
			TextField("3 to 10,000", text: $entry).keyboardType(.numberPad)
			Button("Cancel", role: .cancel) {}
			Button("Done") {
				if let entered { count = entered }
			}
			.disabled(entered == nil)
		}
	}

	private var entered: Int? {
		Int(entry).flatMap { QuickStatBlock.averageCountRange.contains($0) ? $0 : nil }
	}

	private var counts: [Int] {
		let presets = QuickStatBlock.averageCountPresets
		return count == 0 || presets.contains(count) ? presets : (presets + [count]).sorted()
	}
}
