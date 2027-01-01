import CubeDeskData
import CubeDeskPuzzles
import SwiftUI

struct TrainerDiagram: View {
	private let eventType: String
	private let rotate: Int
	private let drawing: TrainerDrawing?

	init(algorithm: TrainerCase, rotate: Int? = nil, cornersOnly: Bool = false) {
		eventType = algorithm.eventType
		self.rotate = rotate ?? algorithm.rotate
		drawing = TrainerMoves.cubeSize(for: eventType).map { size in
			var colors = algorithm.colors
			if cornersOnly && size == 3 && !algorithm.threeD {
				for index in [1, 8, 12, 19] where colors.indices.contains(index) {
					colors[index] = TrainerDrawing.blank
				}
			}
			return TrainerDrawing(
				size: size, colors: colors, threeD: algorithm.threeD, solution: algorithm.baseSolution,
				checkPermutation: !algorithm.isCustom && (size == 4 || algorithm.algoType == "PLL")
			)
		}
	}

	init(eventType: String, colors: [String], threeD: Bool = false, rotate: Int = 0, solution: String = "") {
		self.eventType = eventType
		self.rotate = rotate
		drawing = TrainerMoves.cubeSize(for: eventType).map { size in
			TrainerDrawing(size: size, colors: colors, threeD: threeD, solution: solution)
		}
	}

	var body: some View {
		if let drawing {
			drawing
				.rotationEffect(.degrees(Double(rotate)))
				.accessibilityHidden(true)
		} else {
			PuzzleIconView(id: eventType, look: .solved)
		}
	}
}

struct TrainerDrawing: View {
	static let blank = "#3F464F"
	let colors: [String]
	let layout: TrainerStickerLayout
	private let permutation: [Int]?

	init(size: Int, colors: [String], threeD: Bool, solution: String, checkPermutation: Bool = false) {
		let hasColors = colors.contains { !$0.isEmpty }
		let position = checkPermutation || !hasColors ? TrainerPosition(size: size, solution: solution) : nil
		let edges = checkPermutation ? position?.lastTwoEdges : nil
		permutation = checkPermutation && edges == nil ? position?.permutation : nil
		layout = TrainerStickerLayout(size: size, threeD: edges != nil || threeD)
		let automatic = threeD ? position?.isometric : position?.lastLayer
		let source = edges ?? (hasColors ? colors : automatic ?? [])
		self.colors = layout.tiles.indices.map { source.indices.contains($0) ? source[$0] : Self.blank }
	}

	var body: some View {
		Canvas { context, size in
			let side = min(size.width, size.height)
			context.translateBy(x: (size.width - side) / 2, y: (size.height - side) / 2)
			context.scaleBy(x: side, y: side)
			for (index, tile) in layout.tiles.enumerated() {
				let color: Color
				if let permutation {
					let moved = tile.slot.map { permutation[$0] != $0 } ?? false
					color = moved ? Palette.chart.opacity(0.6) : Self.color(Self.blank)
				} else {
					color = Self.color(colors[index])
				}
				context.fill(tile.path, with: .color(color))
			}
			if let permutation {
				layout.drawArrows(permutation, in: &context)
			}
		}
	}

	static func color(_ hex: String) -> Color {
		if hex == "#000000" { return Palette.chart }
		return Color(hex: UInt32(hex.drop(while: { $0 == "#" }), radix: 16) ?? 0x3F464F)
	}
}
