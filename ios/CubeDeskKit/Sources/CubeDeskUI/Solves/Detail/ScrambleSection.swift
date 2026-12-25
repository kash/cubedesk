import CubeDeskCore
import SwiftUI

struct ScrambleSection: View {
	private static let longestBesidePuzzle = 30

	let solve: Solve
	@Environment(AppModel.self) private var model

	var body: some View {
		let type = model.settings.event(id: solve.eventType)?.scramble ?? ""
		let moveCount = ScrambleToken.tokens(solve.scramble).count
		let showsPuzzle = ScramblePuzzle.supports(type)
		if moveCount > 0 {
			VStack(alignment: .leading, spacing: Spacing.m) {
				if solve.isSmartCube {
					DetailSection(title: "Scramble") {
						CopyButton(text: solve.scramble, label: "Copy scramble")
					} content: {
						EmptyView()
					}
				}
				if moveCount <= Self.longestBesidePuzzle, showsPuzzle {
					HStack(spacing: Spacing.m) {
						MovesGrid(moves: solve.scramble, columns: 4, fontSize: 25)
						puzzle(type).frame(width: 156, height: 156)
					}
				} else {
					VStack(spacing: Spacing.xl) {
						MovesGrid(
							moves: solve.scramble, columns: type == "minx" ? 11 : moveCount > Self.longestBesidePuzzle ? 8 : 6,
							fontSize: moveCount > Self.longestBesidePuzzle ? 18 : 25
						)
						if showsPuzzle { puzzle(type).frame(height: 220) }
					}
				}
			}
			.contextMenu {
				Button("Copy scramble", systemImage: "doc.on.doc") { UIPasteboard.general.string = solve.scramble }
			}
		}
	}

	@ViewBuilder private func puzzle(_ type: String) -> some View {
		if solve.isSmartCube {
			ScrambleDrawingView(scramble: solve.scramble, scrambleTypeID: type)
		} else {
			ScramblePuzzle(scramble: solve.scramble, typeID: type)
		}
	}
}
