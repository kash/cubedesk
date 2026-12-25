import SwiftUI

public enum Numerals {
	public static func font(size: CGFloat, weight: Font.Weight = .semibold, width: Font.Width = .standard) -> Font {
		.system(size: size, weight: weight).width(width).monospacedDigit()
	}

	static func uiFont(size: CGFloat, weight: UIFont.Weight = .semibold, width: UIFont.Width = .standard) -> UIFont {
		let font = UIFont.systemFont(ofSize: size, weight: weight, width: width)
		let tabular: [UIFontDescriptor.FeatureKey: Int] = [
			.type: kNumberSpacingType, .selector: kMonospacedNumbersSelector,
		]
		return UIFont(descriptor: font.fontDescriptor.addingAttributes([.featureSettings: [tabular]]), size: size)
	}
}

public extension View {
	func numerals(
		_ size: CGFloat, weight: Font.Weight = .semibold, width: Font.Width = .standard,
		relativeTo style: Font.TextStyle = .title
	) -> some View {
		modifier(NumeralsModifier(size: size, weight: weight, width: width, style: style))
	}
}

private struct NumeralsModifier: ViewModifier {
	@ScaledMetric private var size: CGFloat
	private let weight: Font.Weight
	private let width: Font.Width

	init(size: CGFloat, weight: Font.Weight, width: Font.Width, style: Font.TextStyle) {
		_size = ScaledMetric(wrappedValue: size, relativeTo: style)
		self.weight = weight
		self.width = width
	}

	func body(content: Content) -> some View {
		content.font(Numerals.font(size: size, weight: weight, width: width))
	}
}
