import CubeDeskCore
import SwiftUI

struct InputIcon: View {
	private static let grid: CGFloat = 28
	private static let line = StrokeStyle(lineWidth: 1.6, lineCap: .round, lineJoin: .round)
	private static let detail = StrokeStyle(lineWidth: 1.1, lineCap: .round, lineJoin: .round)

	let input: DeviceSettings.TimerInput

	var body: some View {
		Canvas { context, size in
			let scale = min(size.width, size.height) / Self.grid
			context.translateBy(x: (size.width - Self.grid * scale) / 2, y: (size.height - Self.grid * scale) / 2)
			context.scaleBy(x: scale, y: scale)
			switch input {
			case .touch: drawTouch(in: &context)
			case .smartCube: drawCube(in: &context)
			case .smartTimer: drawTimer(in: &context)
			}
		}
		.accessibilityHidden(true)
	}

	private func drawTouch(in context: inout GraphicsContext) {
		let tip = CGPoint(x: 14, y: 14.4)
		var path = Path()
		path.move(to: CGPoint(x: 10.8, y: 25.6))
		path.addLine(to: CGPoint(x: 10.8, y: tip.y))
		path.addArc(center: tip, radius: 3.2, startAngle: .degrees(180), endAngle: .degrees(360), clockwise: false)
		path.addLine(to: CGPoint(x: 17.2, y: 25.6))
		path.addPath(Self.waves(from: tip, radii: (7.2, 10.8), spread: (65, 54)))
		context.stroke(path, with: .foreground, style: Self.line)
	}

	private func drawCube(in context: inout GraphicsContext) {
		let center = CGPoint(x: 14, y: 17.4)
		let corners = (0..<6).map { index in
			let angle = Angle.degrees(Double(index) * 60 - 90).radians
			return CGPoint(x: center.x + 8.4 * cos(angle), y: center.y + 8.4 * sin(angle))
		}
		var outline = Path()
		outline.addLines(corners)
		outline.closeSubpath()
		for corner in [corners[1], corners[3], corners[5]] {
			outline.move(to: center)
			outline.addLine(to: corner)
		}
		outline.addPath(Self.waves(from: corners[0], radii: (3.4, 6.6), spread: (42, 36)))
		var stickers = Path()
		let cuts: [(CGPoint, CGPoint, CGPoint, CGPoint)] = [
			(corners[5], corners[0], center, corners[1]), (corners[0], corners[1], corners[5], center),
			(corners[5], corners[4], center, corners[3]), (corners[5], center, corners[4], corners[3]),
			(corners[1], corners[2], center, corners[3]), (center, corners[1], corners[3], corners[2]),
		]
		for cut in cuts {
			stickers.move(to: Self.middle(cut.0, cut.1))
			stickers.addLine(to: Self.middle(cut.2, cut.3))
		}
		context.stroke(outline, with: .foreground, style: Self.line)
		context.opacity = 0.7
		context.stroke(stickers, with: .foreground, style: Self.detail)
	}

	private func drawTimer(in context: inout GraphicsContext) {
		var path = Path(roundedRect: CGRect(x: 1.8, y: 11.6, width: 24.4, height: 12.4), cornerRadius: 4.4, style: .continuous)
		for y in [16.3, 19.3] {
			path.move(to: CGPoint(x: 12, y: y))
			path.addLine(to: CGPoint(x: 16, y: y))
		}
		path.addPath(Self.waves(from: CGPoint(x: 14, y: 11.6), radii: (3.4, 6.6), spread: (42, 36)))
		context.stroke(path, with: .foreground, style: Self.line)
		for x in [7.3, 20.7] {
			context.fill(Path(ellipseIn: CGRect(x: x - 2.3, y: 15.5, width: 4.6, height: 4.6)), with: .foreground)
		}
	}

	private static func waves(from point: CGPoint, radii: (CGFloat, CGFloat), spread: (Double, Double)) -> Path {
		var path = Path()
		for (radius, spread) in [(radii.0, spread.0), (radii.1, spread.1)] {
			let start = Angle.degrees(270 - spread)
			path.move(to: CGPoint(x: point.x + radius * cos(start.radians), y: point.y + radius * sin(start.radians)))
			path.addArc(center: point, radius: radius, startAngle: start, endAngle: .degrees(270 + spread), clockwise: false)
		}
		return path
	}

	private static func middle(_ first: CGPoint, _ second: CGPoint) -> CGPoint {
		CGPoint(x: (first.x + second.x) / 2, y: (first.y + second.y) / 2)
	}
}
