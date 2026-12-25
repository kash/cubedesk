import CubeDeskCore
import UIKit

struct SolveRowMetrics: Equatable {
	static let padding: CGFloat = 11
	static let lineSpacing: CGFloat = 3

	let timeFont: UIFont
	let noteFont: UIFont
	let detailFont: UIFont
	let isStacked: Bool
	let showsDetails: Bool

	init(font: TimerFont, showsDetails: Bool, traits: UITraitCollection) {
		self.showsDetails = showsDetails
		isStacked = traits.preferredContentSizeCategory.isAccessibilityCategory
		timeFont = font.uiFont(size: 21, weight: .medium, relativeTo: .title3, traits: traits)
		let detail = UIFont.preferredFont(forTextStyle: .footnote, compatibleWith: traits)
		detailFont = .monospacedDigitSystemFont(ofSize: detail.pointSize, weight: .regular)
		noteFont = .monospacedDigitSystemFont(ofSize: detail.pointSize, weight: .semibold)
	}

	var height: CGFloat {
		var lines = [timeFont.lineHeight]
		if showsDetails { lines.append(detailFont.lineHeight) }
		if isStacked { lines.append(detailFont.lineHeight) }
		let text = lines.reduce(0, +) + Self.lineSpacing * CGFloat(lines.count - 1)
		return max(48, (text + Self.padding * 2).rounded(.up))
	}
}
