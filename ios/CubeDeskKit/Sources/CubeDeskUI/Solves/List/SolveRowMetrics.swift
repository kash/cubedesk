import SwiftUI
import UIKit

struct SolveRowMetrics: Equatable {
	private static let padding: CGFloat = 9

	let timeFont: UIFont
	let wordFont: UIFont
	let detailFont: UIFont
	let rowHeight: CGFloat
	let headerHeight: CGFloat
	let drawingSize: CGFloat
	let scale: CGFloat

	init(isGroupedByDay: Bool, traits: UITraitCollection) {
		func scaled(_ size: CGFloat, _ style: UIFont.TextStyle) -> CGFloat {
			UIFontMetrics(forTextStyle: style).scaledValue(for: size, compatibleWith: traits)
		}
		timeFont = Numerals.uiFont(size: scaled(17, .body))
		wordFont = Numerals.uiFont(size: scaled(13, .footnote), weight: .medium)
		detailFont = Numerals.uiFont(size: scaled(13, .footnote), weight: .regular)
		rowHeight = max(56, (timeFont.lineHeight + detailFont.lineHeight + 1 + Self.padding * 2).rounded(.up))
		headerHeight = isGroupedByDay ? (detailFont.lineHeight + 24).rounded(.up) : 0
		drawingSize = min(56, scaled(34, .body)).rounded()
		scale = max(traits.displayScale, 1)
	}
}
