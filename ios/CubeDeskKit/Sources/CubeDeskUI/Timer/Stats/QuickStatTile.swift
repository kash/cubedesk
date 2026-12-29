import CubeDeskCore
import SwiftUI

struct QuickStatTile: View {
	let block: QuickStatBlock
	let value: String
	let open: () -> Void

	var body: some View {
		GeometryReader { proxy in
			VStack(alignment: .leading, spacing: 0) {
				Text(block.shortLabel.isEmpty ? "single" : block.shortLabel)
					.font(.system(size: 12, weight: .medium))
					.foregroundStyle(Palette.secondaryText)
					.accessibilityHidden(true)
				Text(value)
					.font(Numerals.font(size: valueSize(in: proxy.size)))
					.foregroundStyle(StatColor.color(block.colorName))
					.minimumScaleFactor(0.5)
					.contentTransition(.numericText())
					.moduleValue(action: open)
					.accessibilityLabel("\(block.description()), \(value)")
			}
			.lineLimit(1)
			.frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
		}
	}

	private func valueSize(in size: CGSize) -> CGFloat {
		min(max(size.height * (size.height < 58 ? 0.4 : 0.46), 15), size.width * 0.3, 46)
	}
}
