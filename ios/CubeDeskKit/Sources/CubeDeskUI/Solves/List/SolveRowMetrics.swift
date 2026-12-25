import CubeDeskCore
import SwiftUI
import UIKit

struct SolveRowMetrics: Equatable {
	private static let traceShare: CGFloat = 0.36
	private static let widestShare: CGFloat = 0.6

	let timeFont: UIFont
	let noteFont: UIFont
	let titleFont: UIFont
	let isStacked: Bool
	let rowHeight: CGFloat
	let headerHeight: CGFloat
	let left: CGFloat
	let trace: ClosedRange<CGFloat>
	let dateEdge: CGFloat?

	init(contents: SolveListContents?, decimals: Int, bounds: CGRect, insets: UIEdgeInsets, traits: UITraitCollection) {
		let category = min(traits.preferredContentSizeCategory, .accessibilityLarge)
		let capped = UITraitCollection(preferredContentSizeCategory: category)
		func scaled(_ size: CGFloat, _ style: UIFont.TextStyle) -> CGFloat {
			UIFontMetrics(forTextStyle: style).scaledValue(for: size, compatibleWith: capped)
		}
		isStacked = category.isAccessibilityCategory
		timeFont = Numerals.uiFont(size: scaled(34, .title1))
		noteFont = .systemFont(ofSize: scaled(13, .footnote), weight: .semibold)
		titleFont = .systemFont(ofSize: scaled(15, .subheadline), weight: .semibold)
		rowHeight = max(50, (timeFont.capHeight + (isStacked ? noteFont.lineHeight + 8 : 0) + 24).rounded(.up))

		let isByDay = contents?.isGroupedByDay != false
		headerHeight = isByDay ? (titleFont.lineHeight + noteFont.lineHeight + 26).rounded(.up) : 0
		left = insets.left + Spacing.margin
		let right = bounds.width - insets.right - Spacing.margin - 5
		let width = max(0, right - left)

		let longest = TimeFormat.string(contents?.scale.longestTime, decimals: decimals)
		var text = Self.width(longest, timeFont)
		if !isStacked { text += Self.width(contents?.hasOneEvent == false ? "+2 Pyraminx" : "Was best", noteFont) + 8 }
		let start = left + min(max(width * Self.traceShare, text + 20), width * Self.widestShare)
		dateEdge = isByDay ? nil : right + 5
		let end = isByDay ? right : right - Self.width("Mar 28, 2028", noteFont) - 16
		trace = start...max(start, end)
	}

	func x(_ position: Double) -> CGFloat {
		trace.lowerBound + (trace.upperBound - trace.lowerBound) * position
	}

	private static func width(_ text: String, _ font: UIFont) -> CGFloat {
		(text as NSString).size(withAttributes: [.font: font]).width.rounded(.up)
	}
}
