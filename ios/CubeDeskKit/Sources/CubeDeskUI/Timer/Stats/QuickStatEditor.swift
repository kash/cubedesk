import CubeDeskCore
import SwiftUI

struct QuickStatEditor: View {
	@Binding var block: QuickStatBlock
	let canRemove: Bool
	let remove: () -> Void

	var body: some View {
		VStack(alignment: .leading, spacing: 0) {
			SegmentedControl([QuickStatBlock.StatType.single, .average], selection: type) {
				$0 == .single ? "Single" : "Average"
			}
			.padding(.bottom, Spacing.s)
			if block.statType == .average {
				row("Solves") { AverageCountPicker(count: averageCount) }
				Hairline()
			}
			if !isOverallAverage {
				row("Show") {
					Menu {
						Picker("Show", selection: $block.sortBy) {
							ForEach(orders, id: \.self) { Text($0.rawValue.capitalized).tag($0) }
						}
					} label: {
						PickerLabel(block.sortBy.rawValue.capitalized)
					}
					.buttonStyle(.outline)
				}
				Hairline()
			}
			Toggle(isOn: $block.session) { label("This session only") }
				.tint(Palette.green)
				.frame(minHeight: 56)
			Hairline()
			StatColorPicker(selection: $block.colorName)
				.padding(.vertical, Spacing.s)
			if canRemove {
				Hairline()
				Button(role: .destructive, action: remove) {
					Text("Remove stat")
						.font(.system(.callout, weight: .medium))
						.foregroundStyle(Palette.danger)
						.frame(maxWidth: .infinity, minHeight: 56, alignment: .leading)
						.contentShape(.rect)
				}
				.buttonStyle(PressFadeStyle())
			}
		}
	}

	private func row(_ title: String, @ViewBuilder control: () -> some View) -> some View {
		HStack {
			label(title)
			Spacer(minLength: Spacing.m)
			control()
		}
		.frame(minHeight: 56)
	}

	private func label(_ title: String) -> some View {
		Text(title)
			.font(.system(.callout, weight: .medium))
			.foregroundStyle(Palette.text)
	}

	private var isOverallAverage: Bool { block.statType == .average && block.averageCount == 0 }

	private var orders: [QuickStatBlock.SortBy] {
		block.statType == .average ? [.current, .best, .worst] : [.best, .worst]
	}

	private var type: Binding<QuickStatBlock.StatType> {
		Binding {
			block.statType
		} set: { type in
			var block = block
			block.statType = type
			if type == .single, block.sortBy == .current { block.sortBy = .best }
			if type == .average, block.averageCount == 0 { block.sortBy = .current }
			self.block = block
		}
	}

	private var averageCount: Binding<Int> {
		Binding {
			block.averageCount
		} set: { count in
			var block = block
			block.averageCount = count
			if count == 0 { block.sortBy = .current }
			self.block = block
		}
	}
}
