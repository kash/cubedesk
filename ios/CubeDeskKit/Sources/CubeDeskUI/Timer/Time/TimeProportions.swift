import UIKit

@MainActor
struct TimeProportions {
	private static var known: [TimerFont: TimeProportions] = [:]

	let widthPerPoint: CGFloat
	let capHeightPerPoint: CGFloat

	static func of(_ font: TimerFont) -> TimeProportions {
		if let proportions = known[font] { return proportions }
		let probe = DigitGlyphs(font: font.uiFont(size: 100), scale: 1)
		let proportions = TimeProportions(
			widthPerPoint: probe.width(of: TimeStrip.shortestTime) / 100, capHeightPerPoint: probe.font.capHeight / 100
		)
		known[font] = proportions
		return proportions
	}
}
