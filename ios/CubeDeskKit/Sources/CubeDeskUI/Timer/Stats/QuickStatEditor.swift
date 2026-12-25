import CubeDeskCore
import SwiftUI

struct QuickStatEditor: View {
	@Binding var block: QuickStatBlock
	let canRemove: Bool
	let remove: () -> Void

	var body: some View {
		Form {
			Section {
				Picker("Type", selection: type) {
					Text("Single").tag(QuickStatBlock.StatType.single)
					Text("Average").tag(QuickStatBlock.StatType.average)
				}
				.pickerStyle(.segmented)
				.listRowInsets(EdgeInsets(top: 10, leading: 12, bottom: 10, trailing: 12))
				if block.statType == .average { solveCount }
				if !isOverallAverage {
					Picker("Show", selection: $block.sortBy) {
						if block.statType == .average { Text("Current").tag(QuickStatBlock.SortBy.current) }
						Text("Best").tag(QuickStatBlock.SortBy.best)
						Text("Worst").tag(QuickStatBlock.SortBy.worst)
					}
				}
				Toggle("This session only", isOn: $block.session)
			}
			.listRowBackground(Palette.surface)
			Section("Color") { StatColorPicker(selection: $block.colorName) }
				.listRowBackground(Palette.surface)
			if canRemove {
				Section {
					Button("Remove stat", role: .destructive, action: remove)
				}
				.listRowBackground(Palette.surface)
			}
		}
		.scrollContentBackground(.hidden)
	}

	private var isOverallAverage: Bool { block.statType == .average && block.averageCount == 0 }

	private var solveCount: some View {
		NavigationLink {
			AverageCountPicker(count: averageCount)
		} label: {
			LabeledContent("Solves", value: block.averageCount > 0 ? CountText.number(block.averageCount) : "All")
		}
	}

	private var type: Binding<QuickStatBlock.StatType> {
		Binding {
			block.statType
		} set: { type in
			block.statType = type
			if type == .single, block.sortBy == .current { block.sortBy = .best }
			if isOverallAverage { block.sortBy = .current }
		}
	}

	private var averageCount: Binding<Int> {
		Binding {
			block.averageCount
		} set: { count in
			block.averageCount = count
			if count == 0 { block.sortBy = .current }
		}
	}
}
