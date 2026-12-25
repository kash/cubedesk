import CubeDeskCore
import CubeDeskPuzzles
import SwiftUI

struct PuzzleIconView: View {
	enum Look {
		case plain, solved, scrambled
	}

	private static let colors: [StickerColor] = [.white, .red, .green, .blue, .orange, .yellow]

	let id: String
	var look = Look.plain

	var body: some View {
		Canvas { context, size in
			guard let icon = PuzzleIcon.make(id: id) ?? PuzzleIcon.make(id: "none") else { return }
			let side = min(size.width, size.height)
			context.translateBy(x: (size.width - side) / 2, y: (size.height - side) / 2)
			context.scaleBy(x: side, y: side)
			let join = StrokeStyle(lineWidth: icon.cornerRadius * 2, lineJoin: .round)
			for (index, facet) in icon.facets.enumerated() {
				var path = Path()
				path.addLines(facet.points)
				path.closeSubpath()
				let shading = GraphicsContext.Shading.color(color(of: facet, at: index))
				context.fill(path, with: shading)
				if icon.cornerRadius > 0 { context.stroke(path, with: shading, style: join) }
			}
		}
		.accessibilityHidden(true)
	}

	private func color(of facet: PuzzleIcon.Facet, at index: Int) -> Color {
		switch look {
		case .plain: Color(white: facet.light)
		case .solved: Color(hex: facet.color.hex)
		case .scrambled: Color(hex: Self.colors[(index * 7 + index / 4 * 5) % 6].hex)
		}
	}
}
