import CubeDeskCore
import SwiftUI

struct CustomizeStatsSheet: View {
	let model: TimerModel
	@State private var selection = 0
	@Environment(\.dismiss) private var dismiss
	@Environment(\.verticalSizeClass) private var verticalSizeClass

	private var blocks: [QuickStatBlock] { model.settings.quickStatBlocks }

	var body: some View {
		SheetPage("Customize stats") {
			ScrollView {
				let layout = verticalSizeClass == .compact
					? AnyLayout(HStackLayout(alignment: .top, spacing: Spacing.xl)) : AnyLayout(VStackLayout(spacing: Spacing.l))
				layout {
					preview
					if blocks.indices.contains(selection) {
						QuickStatEditor(block: block, canRemove: blocks.count > 1, remove: remove)
					}
				}
				.padding(.horizontal, Spacing.margin)
				.padding(.top, Spacing.l)
				.padding(.bottom, Spacing.xxl)
			}
		} actions: {
			IconButton("Add stat", systemImage: "plus", action: add)
				.disabled(blocks.count >= QuickStatBlock.maximumBlocks)
				.opacity(blocks.count >= QuickStatBlock.maximumBlocks ? 0.3 : 1)
			IconButton("Close", systemImage: "xmark") { dismiss() }
		}
	}

	private var preview: some View {
		let values = QuickStatValues(model: model)
		return QuickStatLayout {
			ForEach(Array(blocks.enumerated()), id: \.offset) { index, block in
				Button { select(index) } label: {
					QuickStatTile(block: block, value: values.text(for: block))
						.background {
							RoundedRectangle(cornerRadius: Radius.control, style: .continuous)
								.fill(Palette.raised)
								.padding(.leading, -Spacing.s)
								.padding(.trailing, Spacing.s)
								.opacity(index == selection ? 1 : 0)
						}
						.contentShape(.rect)
				}
				.buttonStyle(PressFadeStyle())
				.accessibilityLabel("Stat \(index + 1), \(block.description())")
				.accessibilityAddTraits(index == selection ? .isSelected : [])
			}
		}
		.padding(Spacing.l)
		.frame(height: 300)
		.panel()
		.dynamicTypeSize(...DynamicTypeSize.xxLarge)
	}

	private var block: Binding<QuickStatBlock> {
		Binding {
			blocks.indices.contains(selection) ? blocks[selection] : QuickStatBlock.defaults[0]
		} set: { block in
			withAnimation(Motion.snappy) {
				model.settings.update {
					if $0.quickStatBlocks.indices.contains(selection) { $0.quickStatBlocks[selection] = block }
				}
			}
		}
	}

	private func select(_ index: Int) {
		if index == selection { return }
		Haptics.shared.select()
		withAnimation(Motion.fade) { selection = index }
	}

	private func add() {
		guard blocks.count < QuickStatBlock.maximumBlocks else { return }
		Haptics.shared.select()
		let defaults = QuickStatBlock.defaults
		let block = defaults.first { !blocks.contains($0) } ?? defaults[blocks.count % defaults.count]
		withAnimation(Motion.snappy) {
			model.settings.update { $0.quickStatBlocks.append(block) }
			selection = blocks.count - 1
		}
	}

	private func remove() {
		guard blocks.count > 1 else { return }
		Haptics.shared.select()
		withAnimation(Motion.snappy) {
			let removed = selection
			selection = max(0, selection - 1)
			model.settings.update { _ = $0.quickStatBlocks.remove(at: removed) }
		}
	}
}
