import CubeDeskCore
import SwiftUI

struct QuickStatTile: View {
	let block: QuickStatBlock
	let value: String
	let font: TimerFont

	var body: some View {
		GeometryReader { proxy in
			let isCompact = proxy.size.height < 58
			VStack(alignment: .leading, spacing: 0) {
				Text(block.shortLabel.isEmpty ? "single" : block.shortLabel)
					.font(.system(size: isCompact ? 11 : 13, weight: .medium))
					.foregroundStyle(Palette.tertiaryText)
				Text(value)
					.font(font.font(size: valueSize(in: proxy.size), weight: .medium))
					.foregroundStyle(StatColor.color(block.colorName))
					.minimumScaleFactor(0.5)
					.contentTransition(.numericText())
			}
			.lineLimit(1)
			.frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
		}
	}

	private func valueSize(in size: CGSize) -> CGFloat {
		min(max(size.height * 0.44, 15), size.width * 0.23, 46)
	}
}
