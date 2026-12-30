import SwiftUI

struct TabIcon {
	let outline: UIImage
	let filled: UIImage

	private static let icons = Dictionary(uniqueKeysWithValues: AppTab.allCases.map { ($0, TabIcon($0)) })

	static func renderInBackground() {
		Task.detached(priority: .userInitiated) {
			_ = icons
			_ = TabLensGPU.shared
		}
	}

	static subscript(tab: AppTab) -> TabIcon {
		icons[tab]!
	}

	private init(_ tab: AppTab) {
		let renderer = UIGraphicsImageRenderer(size: CGSize(width: 26, height: 26))
		func render(filled: Bool) -> UIImage {
			renderer.image { Self.draw(tab, in: $0.cgContext, filled: filled) }.withRenderingMode(.alwaysTemplate)
		}
		outline = render(filled: false)
		filled = render(filled: true)
	}

	private static func draw(_ tab: AppTab, in context: CGContext, filled: Bool) {
		func line(_ points: CGPoint...) {
			context.addLines(between: points)
			context.strokePath()
		}

		func dot(_ x: CGFloat, _ y: CGFloat, radius: CGFloat) {
			context.fillEllipse(in: CGRect(x: x - radius, y: y - radius, width: radius * 2, height: radius * 2))
		}

		context.setLineCap(.round)
		context.setLineJoin(.round)
		context.setLineWidth(2)
		let outline = CGMutablePath()
		if tab == .timer {
			line(.init(x: 10, y: 2.15), .init(x: 16, y: 2.15))
			outline.addRoundedRect(in: CGRect(x: 3.4, y: 5.65, width: 19.2, height: 17.1), cornerWidth: 5.3, cornerHeight: 5.3)
		} else {
			outline.addRoundedRect(in: CGRect(x: 3.1, y: 3.25, width: 19.8, height: 19.5), cornerWidth: 6, cornerHeight: 6)
		}
		context.addPath(outline)
		context.drawPath(using: filled ? .fillStroke : .stroke)
		if filled { context.setBlendMode(.clear) }

		switch tab {
		case .timer:
			line(.init(x: 13, y: 9.5), .init(x: 13, y: 14.75), .init(x: 16.4, y: 16.7))
		case .play:
			line(.init(x: 7, y: 13.1), .init(x: 12.7, y: 13.1))
			line(.init(x: 9.85, y: 10.25), .init(x: 9.85, y: 15.95))
			dot(18.3, 11.4, radius: 1.38)
			dot(15.9, 14.9, radius: 1.38)
		case .stats:
			for (x, top): (CGFloat, CGFloat) in [(8.4, 14.6), (13, 8.35), (17.6, 11.45)] {
				line(.init(x: x, y: 17.7), .init(x: x, y: top))
			}
		case .trainer:
			let tiles = CGMutablePath()
			for (x, y) in [
				(11.51, 6.99),
				(6.99, 11.51), (11.51, 11.51), (16.03, 11.51),
				(6.99, 16.03), (11.51, 16.03),
			] {
				tiles.addRoundedRect(in: CGRect(x: x, y: y, width: 2.98, height: 2.98), cornerWidth: 0.83, cornerHeight: 0.83)
			}
			context.addPath(tiles)
			context.fillPath()
		case .settings:
			context.setLineWidth(1.65)
			for (x, y): (CGFloat, CGFloat) in [(15.4, 10.15), (10.6, 15.85)] {
				line(.init(x: 7.65, y: y), .init(x: 18.35, y: y))
				dot(x, y, radius: 2.32)
			}
		}
	}
}

extension AppTab {
	var title: String {
		switch self {
		case .timer: "Timer"
		case .play: "1v1"
		case .stats: "Stats"
		case .trainer: "Trainer"
		case .settings: "Settings"
		}
	}

	func icon(selected: Bool) -> Image {
		Image(uiImage: selected ? TabIcon[self].filled : TabIcon[self].outline)
	}
}
