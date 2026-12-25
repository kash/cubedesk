import CubeDeskCore
import SwiftUI

struct CustomizeStatsSheet: View {
	let model: TimerModel
	@State private var selection = 0
	@Environment(\.dismiss) private var dismiss

	private var blocks: [QuickStatBlock] { model.settings.quickStatBlocks }

	var body: some View {
		NavigationStack {
			VStack(spacing: 0) {
				preview
				if blocks.indices.contains(selection) {
					QuickStatEditor(block: block, canRemove: blocks.count > 1, remove: remove)
				}
			}
			.navigationTitle("Customize stats")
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
		return QuickStatLayout {
			ForEach(Array(blocks.enumerated()), id: \.offset) { index, block in
				Button { select(index) } label: {
					QuickStatTile(block: block, value: values.text(for: block), font: model.font)
						.padding(.horizontal, Spacing.s)
						.background(
							index == selection ? Palette.pressed : Palette.surface, in: .rect(cornerRadius: 10, style: .continuous)
						)
				}
				.buttonStyle(.plain)
				.accessibilityLabel("Stat \(index + 1), \(block.description())")
				.accessibilityAddTraits(index == selection ? .isSelected : [])
			}
		}
		.frame(height: 214)
		.padding(Spacing.l)
		.dynamicTypeSize(...DynamicTypeSize.xxLarge)
	}

	private var block: Binding<QuickStatBlock> {
		Binding {
			blocks.indices.contains(selection) ? blocks[selection] : QuickStatBlock.defaults[0]
		} set: { block in
			model.settings.update {
				if $0.quickStatBlocks.indices.contains(selection) { $0.quickStatBlocks[selection] = block }
			}
		}
	}

	private func select(_ index: Int) {
		Haptics.shared.select()
		withAnimation(Motion.snappy) { selection = index }
	}

	private func add() {
		guard blocks.count < QuickStatBlock.maximumBlocks else { return }
		let defaults = QuickStatBlock.defaults
		let block = defaults[blocks.count % defaults.count]
		withAnimation(Motion.snappy) {
			model.settings.update { $0.quickStatBlocks.append(block) }
			selection = blocks.count - 1
		}
	}

	private func remove() {
		guard blocks.count > 1 else { return }
		withAnimation(Motion.snappy) {
			let removed = selection
			selection = max(0, selection - 1)
			model.settings.update { _ = $0.quickStatBlocks.remove(at: removed) }
		}
	}
}
