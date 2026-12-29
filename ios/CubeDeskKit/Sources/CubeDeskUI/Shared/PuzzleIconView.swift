import CubeDeskCore
import CubeDeskPuzzles
import SwiftUI

struct PuzzleIconView: View {
	enum Look {
		case plain, solved
	}

	let id: String
	var look = Look.plain

	var body: some View {
		Canvas { context, size in
			guard let icon = PuzzleIcon.make(id: id) ?? PuzzleIcon.make(id: "none") else { return }
			let side = min(size.width, size.height)
			context.translateBy(x: (size.width - side) / 2, y: (size.height - side) / 2)
			context.scaleBy(x: side, y: side)
			let join = StrokeStyle(lineWidth: icon.cornerRadius * 2, lineJoin: .round)
			for facet in icon.facets {
				var path = Path()
				path.addLines(facet.points)
				path.closeSubpath()
				let color = look == .solved ? Color(hex: facet.color.hex) : Color(white: facet.light)
				let shading = GraphicsContext.Shading.color(color)
				context.fill(path, with: shading)
				if icon.cornerRadius > 0 { context.stroke(path, with: shading, style: join) }
			}
		}
		.accessibilityHidden(true)
	}
}
