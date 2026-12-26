import SwiftUI

enum TabIcon {
	static let timer = render { path in
		path.addEllipse(in: CGRect(x: 4, y: 6, width: 18, height: 18))
		path.move(to: CGPoint(x: 13, y: 15))
		path.addLine(to: CGPoint(x: 16.6, y: 11.4))
		path.move(to: CGPoint(x: 10.6, y: 2.6))
		path.addLine(to: CGPoint(x: 15.4, y: 2.6))
	}

	static let solves = render(dots: [CGPoint(x: 6.4, y: 4.2), CGPoint(x: 20, y: 9.6), CGPoint(x: 7.4, y: 16), CGPoint(x: 18.4, y: 22)]) { path in
		path.move(to: CGPoint(x: 6.4, y: 4.2))
		path.addLine(to: CGPoint(x: 20, y: 9.6))
		path.addLine(to: CGPoint(x: 7.4, y: 16))
		path.addLine(to: CGPoint(x: 18.4, y: 22))
	}

	static let stats = render { path in
		for (x, top) in [(5.0, 13.0), (13.0, 4.0), (21.0, 9.0)] {
			path.move(to: CGPoint(x: x, y: 22))
			path.addLine(to: CGPoint(x: x, y: top))
		}
	}

	static let settings = render(rings: [CGPoint(x: 17, y: 8), CGPoint(x: 9, y: 18)]) { path in
		path.move(to: CGPoint(x: 4, y: 8))
		path.addLine(to: CGPoint(x: 13.6, y: 8))
		path.move(to: CGPoint(x: 20.4, y: 8))
		path.addLine(to: CGPoint(x: 22, y: 8))
		path.move(to: CGPoint(x: 4, y: 18))
		path.addLine(to: CGPoint(x: 5.6, y: 18))
		path.move(to: CGPoint(x: 12.4, y: 18))
		path.addLine(to: CGPoint(x: 22, y: 18))
	}

	static func renderInBackground() {
		Task.detached(priority: .userInitiated) { _ = (timer, solves, stats, settings) }
	}

	private static func render(
		dots: [CGPoint] = [], rings: [CGPoint] = [], _ draw: (inout Path) -> Void
	) -> Image {
		var path = Path()
		draw(&path)
		for ring in rings { path.addEllipse(in: CGRect(x: ring.x - 3.4, y: ring.y - 3.4, width: 6.8, height: 6.8)) }
		let size = CGSize(width: 26, height: 26)
		let image = UIGraphicsImageRenderer(size: size).image { context in
			let canvas = context.cgContext
			canvas.setLineWidth(2.1)
			canvas.setLineCap(.round)
			canvas.setLineJoin(.round)
			canvas.addPath(path.cgPath)
			canvas.strokePath()
			for dot in dots { canvas.fillEllipse(in: CGRect(x: dot.x - 2.7, y: dot.y - 2.7, width: 5.4, height: 5.4)) }
		}
		return Image(uiImage: image.withRenderingMode(.alwaysTemplate))
	}
}
