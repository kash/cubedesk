import CubeDeskCore
import UIKit

@MainActor
final class DigitGlyphs {
	struct Glyph {
		let image: CGImage?
		let width: CGFloat
	}

	private struct Key: Hashable {
		let character: Character
		let color: UIColor
	}

	private static let punctuationShare: CGFloat = 0.52
	private static let overhang: CGFloat = 0.12

	let font: UIFont
	let digitWidth: CGFloat
	let height: CGFloat
	let overhang: CGFloat
	private let scale: CGFloat
	private var glyphs: [Key: Glyph] = [:]
	private var widths: [Character: CGFloat] = [:]

	init(font: UIFont, scale: CGFloat) {
		self.font = font
		self.scale = scale
		digitWidth = "0123456789".map { Self.advance(of: $0, in: font) }.max() ?? font.pointSize * 0.6
		height = (font.ascender - font.descender).rounded(.up)
		overhang = (font.pointSize * Self.overhang).rounded(.up)
	}

	func width(of character: Character) -> CGFloat {
		if character.isNumber { return digitWidth }
		if let width = widths[character] { return width }
		let natural = Self.advance(of: character, in: font)
		let width = character == "." || character == ":" ? min(natural, digitWidth * Self.punctuationShare) : natural
		widths[character] = width
		return width
	}

	func width(of text: String) -> CGFloat {
		text.reduce(0) { $0 + width(of: $1) }
	}

	func glyph(_ character: Character, color: UIColor) -> Glyph {
		let key = Key(character: character, color: color)
		if let glyph = glyphs[key] { return glyph }
		let glyph = Glyph(image: draw(character, color: color), width: width(of: character))
		glyphs[key] = glyph
		return glyph
	}

	private func draw(_ character: Character, color: UIColor) -> CGImage? {
		let size = CGSize(width: width(of: character) + overhang * 2, height: height)
		let format = UIGraphicsImageRendererFormat()
		format.scale = scale
		format.opaque = false
		return UIGraphicsImageRenderer(size: size, format: format).image { _ in
			let text = String(character) as NSString
			let attributes: [NSAttributedString.Key: Any] = [.font: font, .foregroundColor: color]
			let natural = Self.advance(of: character, in: font)
			text.draw(at: CGPoint(x: (size.width - natural) / 2, y: 0), withAttributes: attributes)
		}.cgImage
	}

	private static func advance(of character: Character, in font: UIFont) -> CGFloat {
		(String(character) as NSString).size(withAttributes: [.font: font]).width
	}
}
