import CubeDeskCore
import SwiftUI

struct ScrambleSection: View {
	let solve: Solve
	let typeID: String
	let font: TimerFont
	let width: CGFloat
	let revealMoves: () -> Void

	@Environment(\.verticalSizeClass) private var height
	@ScaledMetric(relativeTo: .callout) private var size: CGFloat = 16
	@State private var expanded = false

	static let movesID = "scrambleMoves"

	var body: some View {
		let tokens = ScrambleToken.tokens(solve.scramble)
		if !tokens.isEmpty {
			let hasPuzzle = ScramblePuzzle.supports(typeID) && !solve.isSmartCube
			let puzzleWidth = min(146, width * 0.4)
			let stacked = height == .compact || !hasPuzzle || (ScramblePuzzle.cubeSizes[typeID] ?? 0) >= 4
				|| exceeds(4, at: size, width: width - puzzleWidth - Spacing.l)
			let moveSize = stacked && tokens.count > 25 ? size * 0.875 : size
			let collapsible = stacked && exceeds(3, at: moveSize, width: width)
			let layout = stacked
				? AnyLayout(VStackLayout(spacing: 0)) : AnyLayout(HStackLayout(spacing: Spacing.l))
			layout {
				if hasPuzzle {
					ScramblePuzzle(scramble: solve.scramble, typeID: typeID)
						.frame(width: stacked ? width : puzzleWidth, height: stacked ? puzzleHeight : puzzleWidth * 0.86)
				}
				VStack(spacing: 0) {
					Text(verbatim: solve.scramble)
						.font(font.font(size: moveSize))
						.foregroundStyle(Palette.text)
						.lineSpacing(5)
						.multilineTextAlignment(stacked ? .center : .leading)
						.lineLimit(collapsible && !expanded ? 3 : nil)
						.fixedSize(horizontal: false, vertical: true)
						.frame(maxWidth: .infinity, alignment: stacked ? .center : .leading)
						.contentShape(.rect)
						.contextMenu {
							Button("Copy scramble", systemImage: "doc.on.doc") { UIPasteboard.general.string = solve.scramble }
						}
						.accessibilityLabel("Scramble, \(ScrambleToken.speech(solve.scramble))")
					if collapsible { toggle(count: tokens.count) }
				}
				.padding(.top, stacked && hasPuzzle ? Spacing.m : 0)
				.id(Self.movesID)
			}
			.padding(.vertical, stacked ? 0 : Spacing.s)
			.padding(.bottom, collapsible ? 0 : Spacing.m)
		}
	}

	private var puzzleHeight: CGFloat {
		height == .compact ? 132 : min(184, width * 0.51)
	}

	private func exceeds(_ count: Int, at size: CGFloat, width: CGFloat) -> Bool {
		let face = font.uiFont(size: size)
		let bounds = (solve.scramble as NSString).boundingRect(
			with: CGSize(width: width, height: .greatestFiniteMagnitude),
			options: .usesLineFragmentOrigin, attributes: [.font: face], context: nil
		)
		return bounds.height > ceil(face.lineHeight) * CGFloat(count)
	}

	private func toggle(count: Int) -> some View {
		Button {
			Haptics.shared.select()
			withAnimation(Motion.snappy) { expanded.toggle() } completion: {
				if expanded { revealMoves() }
			}
		} label: {
			HStack(spacing: Spacing.xs) {
				Text(expanded ? "Show fewer moves" : "Show all \(count) moves")
				Image(systemName: "chevron.down")
					.font(.system(size: 10, weight: .semibold))
					.rotationEffect(.degrees(expanded ? 180 : 0))
			}
			.font(.system(.footnote, weight: .medium))
			.foregroundStyle(Palette.chart)
			.frame(minHeight: ControlHeight.compact)
			.contentShape(.rect)
		}
		.buttonStyle(PressFadeStyle())
	}
}
