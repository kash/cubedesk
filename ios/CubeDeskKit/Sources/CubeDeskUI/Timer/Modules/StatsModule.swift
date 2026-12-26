import CubeDeskCore
import SwiftUI

struct StatsModule: View {
	let model: TimerModel
	@State private var shown: [QuickStatBlock: String] = [:]

	var body: some View {
		let blocks = model.settings.quickStatBlocks
		let values = QuickStatValues(model: model)
		let texts = blocks.map { values.text(for: $0, else: shown[$0]) }
		QuickStatLayout {
			ForEach(Array(blocks.enumerated()), id: \.offset) { index, block in
				QuickStatTile(block: block, value: texts[index]) { values.open(block) }
			}
		}
		.onChange(of: texts, initial: true) { shown = Dictionary(zip(blocks, texts)) { $1 } }
	}
}
