import CubeDeskPuzzles
import SwiftUI

struct ScrambleDrawingView: View {
	let scramble: String
	let scrambleTypeID: String
	var frontOnly = false

	var body: some View {
		if let drawing = ScrambleDrawing.make(scrambleTypeID: scrambleTypeID, scramble: scramble, frontOnly: frontOnly) {
			Canvas { context, size in
				let scale = min(size.width / drawing.size.width, size.height / drawing.size.height)
				context.translateBy(
					x: (size.width - drawing.size.width * scale) / 2, y: (size.height - drawing.size.height * scale) / 2
				)
				context.scaleBy(x: scale, y: scale)
				let join = StrokeStyle(lineWidth: drawing.cornerRadius * 2, lineJoin: .round)
				for polygon in drawing.polygons {
					var path = Path()
					path.addLines(polygon.points)
					path.closeSubpath()
					let color = GraphicsContext.Shading.color(Color(hex: polygon.color.hex(for: scrambleTypeID)))
					context.fill(path, with: color)
					context.stroke(path, with: color, style: join)
				}
				for line in drawing.lines {
					var path = Path()
					path.addLines([line.start, line.end])
					context.stroke(path, with: .color(Palette.text.opacity(0.5)), lineWidth: drawing.cornerRadius * 1.5)
				}
			}
			.aspectRatio(drawing.size.width / drawing.size.height, contentMode: .fit)
			.accessibilityLabel("Scrambled puzzle")
		}
	}
}
