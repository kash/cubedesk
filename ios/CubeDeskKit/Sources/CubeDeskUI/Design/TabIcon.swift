import SwiftUI

enum TabIcon {
	static let timer = render { path in
		path.addEllipse(in: CGRect(x: 4, y: 6, width: 18, height: 18))
		path.move(to: CGPoint(x: 13, y: 15))
		path.addLine(to: CGPoint(x: 16.6, y: 11.4))
		path.move(to: CGPoint(x: 10.6, y: 2.6))
		path.addLine(to: CGPoint(x: 15.4, y: 2.6))
	}

	static let play = render { path in
		path.move(to: CGPoint(x: 7.5, y: 12.5))
		path.addLine(to: CGPoint(x: 16, y: 3))
		path.addLine(to: CGPoint(x: 23, y: 3))
		path.addLine(to: CGPoint(x: 23, y: 10))
		path.addLine(to: CGPoint(x: 13.5, y: 18.5))
		path.move(to: CGPoint(x: 10.5, y: 15.5))
		path.addLine(to: CGPoint(x: 17, y: 9))
		path.move(to: CGPoint(x: 6, y: 11))
		path.addLine(to: CGPoint(x: 15, y: 20))
		path.addLine(to: CGPoint(x: 12.5, y: 22.5))
		path.addLine(to: CGPoint(x: 9.5, y: 19.5))
		path.addLine(to: CGPoint(x: 6, y: 23))
		path.addLine(to: CGPoint(x: 3, y: 20))
		path.addLine(to: CGPoint(x: 6.5, y: 16.5))
		path.addLine(to: CGPoint(x: 3.5, y: 13.5))
		path.closeSubpath()
	}

	static let solves = render { path in
		for y: CGFloat in [6, 13, 20] {
			path.move(to: CGPoint(x: 3, y: y))
			path.addLine(to: CGPoint(x: 4, y: y))
			path.move(to: CGPoint(x: 9, y: y))
			path.addLine(to: CGPoint(x: 23, y: y))
		}
	}

	static let stats = render { path in
		for (x, top) in [(5.0, 13.0), (13.0, 4.0), (21.0, 9.0)] {
			path.move(to: CGPoint(x: x, y: 22))
			path.addLine(to: CGPoint(x: x, y: top))
		}
	}

	static let trainer = render { path in
		path.move(to: CGPoint(x: 13, y: 2))
		path.addLine(to: CGPoint(x: 23, y: 7.5))
		path.addLine(to: CGPoint(x: 23, y: 18.5))
		path.addLine(to: CGPoint(x: 13, y: 24))
		path.addLine(to: CGPoint(x: 3, y: 18.5))
		path.addLine(to: CGPoint(x: 3, y: 7.5))
		path.closeSubpath()
		path.move(to: CGPoint(x: 3, y: 7.5))
		path.addLine(to: CGPoint(x: 13, y: 13))
		path.addLine(to: CGPoint(x: 23, y: 7.5))
		path.move(to: CGPoint(x: 13, y: 13))
		path.addLine(to: CGPoint(x: 13, y: 24))
	}

	static func renderInBackground() {
		Task.detached(priority: .userInitiated) { _ = (timer, play, solves, stats, trainer) }
	}

	private static func render(_ draw: (inout Path) -> Void) -> Image {
		var path = Path()
		draw(&path)
		let size = CGSize(width: 26, height: 26)
		let image = UIGraphicsImageRenderer(size: size).image { context in
			let canvas = context.cgContext
			canvas.setLineWidth(2.1)
			canvas.setLineCap(.round)
			canvas.setLineJoin(.round)
			canvas.addPath(path.cgPath)
			canvas.strokePath()
		}
		return Image(uiImage: image.withRenderingMode(.alwaysTemplate))
	}
}

extension AppTab {
	var title: String {
		switch self {
		case .timer: "Timer"
		case .play: "1v1"
		case .solves: "Solves"
		case .stats: "Stats"
		case .trainer: "Trainer"
		}
	}

	@MainActor var icon: Image {
		switch self {
		case .timer: TabIcon.timer
		case .play: TabIcon.play
		case .solves: TabIcon.solves
		case .stats: TabIcon.stats
		case .trainer: TabIcon.trainer
		}
	}
}
