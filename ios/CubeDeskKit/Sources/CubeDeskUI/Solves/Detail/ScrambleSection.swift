import CubeDeskCore
import SwiftUI

struct ScrambleSection: View {
	private static let longScramble = 50

	let solve: Solve
	let typeID: String
	let font: TimerFont
	@Environment(\.verticalSizeClass) private var verticalSizeClass

	var body: some View {
		let tokens = ScrambleToken.tokens(solve.scramble)
		VStack(spacing: Spacing.xl) {
			if !tokens.isEmpty {
				ScrambleLines(
					tokens: tokens, typeID: typeID, font: font, largest: tokens.count > Self.longScramble ? 15 : 19
				)
				.fixedSize(horizontal: false, vertical: true)
				.contentShape(.rect)
				.contextMenu {
					Button("Copy scramble", systemImage: "doc.on.doc") { UIPasteboard.general.string = solve.scramble }
				}
				.accessibilityElement()
				.accessibilityLabel("Scramble, \(ScrambleToken.speech(solve.scramble))")
				if ScramblePuzzle.supports(typeID), !solve.isSmartCube {
					ScramblePuzzle(scramble: solve.scramble, typeID: typeID)
						.padding(Spacing.l)
						.frame(height: verticalSizeClass == .compact ? 196 : 248)
						.panel()
				}
			}
		}
	}
}
