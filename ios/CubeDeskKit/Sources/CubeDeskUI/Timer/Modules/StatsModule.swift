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
				let text = texts[index]
				Button { values.open(block) } label: {
					QuickStatTile(block: block, value: text)
						.contentShape(.rect)
				}
				.buttonStyle(PressFadeStyle())
				.accessibilityElement()
				.accessibilityLabel("\(block.description()), \(text)")
				.accessibilityAddTraits(.isButton)
				.accessibilityAction { values.open(block) }
			}
		}
		.onChange(of: texts, initial: true) { shown = Dictionary(zip(blocks, texts)) { $1 } }
	}
}
