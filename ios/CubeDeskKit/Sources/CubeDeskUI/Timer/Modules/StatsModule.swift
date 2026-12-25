import CubeDeskCore
import SwiftUI

struct StatsModule: View {
	let model: TimerModel

	var body: some View {
		let blocks = model.settings.quickStatBlocks
		let values = QuickStatValues(model: model)
		QuickStatLayout {
			ForEach(Array(blocks.enumerated()), id: \.offset) { _, block in
				Button { values.open(block) } label: {
					QuickStatTile(block: block, value: values.text(for: block))
						.contentShape(.rect)
				}
				.buttonStyle(PressFadeStyle())
				.accessibilityElement()
				.accessibilityLabel("\(block.description()), \(values.text(for: block))")
				.accessibilityAddTraits(.isButton)
				.accessibilityAction { values.open(block) }
			}
		}
	}
}
