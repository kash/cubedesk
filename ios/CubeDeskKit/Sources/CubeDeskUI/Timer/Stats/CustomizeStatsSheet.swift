import CubeDeskCore
import SwiftUI

struct CustomizeStatsSheet: View {
	let model: TimerModel
	@State private var selection = 0
	@Environment(\.dismiss) private var dismiss

	private var blocks: [QuickStatBlock] { model.settings.device.timerStats }

	var body: some View {
		NavigationStack {
			VStack(spacing: 0) {
				preview
				if blocks.indices.contains(selection) {
					QuickStatEditor(block: block, canRemove: blocks.count > 1, remove: remove)
				}
			}
			.navigationTitle("Choose stats")
			.navigationBarTitleDisplayMode(.inline)
			.toolbar {
				ToolbarItem(placement: .topBarLeading) {
					Button("Add stat", systemImage: "plus", action: add)
						.disabled(blocks.count >= QuickStatBlock.maximumBlocks)
				}
				ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() } }
			}
		}
	}

	private var preview: some View {
		let values = QuickStatValues(model: model)
		return LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: Spacing.s), count: 4), spacing: Spacing.s) {
			ForEach(Array(blocks.enumerated()), id: \.offset) { index, block in
				Button { select(index) } label: {
					StatLabel(name: block.shortLabel, value: values.text(for: block), color: StatColor.color(block.colorName))
						.padding(.horizontal, Spacing.m)
						.padding(.vertical, Spacing.s)
						.frame(maxWidth: .infinity, alignment: .leading)
						.background(
							index == selection ? Palette.pressed : Palette.surface,
							in: .rect(cornerRadius: Radius.field, style: .continuous)
						)
				}
				.buttonStyle(PressFadeStyle())
				.accessibilityLabel("Stat \(index + 1), \(block.description())")
				.accessibilityAddTraits(index == selection ? .isSelected : [])
			}
		}
		.padding(Spacing.l)
	}

	private var block: Binding<QuickStatBlock> {
		Binding {
			blocks.indices.contains(selection) ? blocks[selection] : QuickStatBlock.timerDefaults[0]
		} set: { block in
			model.settings.update {
				if $0.device.timerStats.indices.contains(selection) { $0.device.timerStats[selection] = block }
			}
		}
	}

	private func select(_ index: Int) {
		Haptics.shared.select()
		withAnimation(Motion.snappy) { selection = index }
	}

	private func add() {
		guard blocks.count < QuickStatBlock.maximumBlocks else { return }
		let defaults = QuickStatBlock.timerDefaults
		let block = defaults[blocks.count % defaults.count]
		withAnimation(Motion.snappy) {
			model.settings.update { $0.device.timerStats.append(block) }
			selection = blocks.count - 1
		}
	}

	private func remove() {
		guard blocks.count > 1 else { return }
		withAnimation(Motion.snappy) {
			let removed = selection
			selection = max(0, selection - 1)
			model.settings.update { _ = $0.device.timerStats.remove(at: removed) }
		}
	}
}
