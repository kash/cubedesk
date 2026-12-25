import CubeDeskCore
import SwiftUI

struct WelcomeTime: View {
	private static let template = "0.00"
	private static let bearing: CGFloat = 0.03
	private static let probe = DigitGlyphs(font: Numerals.uiFont(size: 100), scale: 1)

	let director: WelcomeDirector
	@State private var width: CGFloat = 0

	var body: some View {
		let widthPerPoint = Self.probe.width(of: Self.template) / 100
		let capHeight = Self.probe.font.capHeight / 100
		let size = min(width / (widthPerPoint - Self.bearing * 2), director.canvas.height * 0.25 / capHeight)
		Color.clear
			.overlay(alignment: .leading) {
				TimeStrip(
					content: content, font: .robotoMono, color: director.beat.isOnColor ? Palette.onAccent : Palette.text,
					maximumSize: size
				)
				.frame(width: max(size * widthPerPoint, 1), height: max(size * capHeight * 1.12, 1))
				.offset(x: -size * Self.bearing)
			}
			.frame(height: max(size * capHeight, 1))
			.onGeometryChange(for: CGFloat.self, of: \.size.width) { width = $0 }
	}

	private var content: TimeStrip.Content {
		if let time = director.solveTime { return .text(TimeFormat.string(time)) }
		if director.beat == .solving, let start = director.solveStart {
			return .running(since: start.instant, decimals: 2)
		}
		return .text(Self.template)
	}
}
