import UIKit

extension TimerFont {
	func uiFont(
		size: CGFloat, weight: Weight = .regular, relativeTo style: UIFont.TextStyle, traits: UITraitCollection
	) -> UIFont {
		Self.registerAll()
		let scaled = UIFontMetrics(forTextStyle: style).scaledValue(for: size, compatibleWith: traits)
		let systemWeight: UIFont.Weight = weight == .medium ? .medium : .regular
		let name = rawValue.replacing(" ", with: "")
		let candidates = weight == .medium ? ["\(name)-Medium", "\(name)-Regular"] : ["\(name)-Regular"]
		let font = candidates.lazy.compactMap { UIFont(name: $0, size: scaled) }.first
		return font ?? .monospacedDigitSystemFont(ofSize: scaled, weight: systemWeight)
	}
}
