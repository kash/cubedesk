import SwiftUI

struct WelcomeLayout: Equatable {
	static let barHeight: CGFloat = 60
	static let formCubeHeight: CGFloat = 104

	var canvas = CGSize.zero
	var insets = EdgeInsets()
	var time: TimePlace?

	var timeFrame: CGRect {
		if let time { return time.frame }
		return CGRect(x: 0, y: canvas.height * 0.48, width: canvas.width, height: 74)
	}

	var hero: CGRect {
		let top = insets.top + Self.barHeight
		let space = max(timeFrame.minY - Spacing.l - top, 80)
		let side = min(space, canvas.width * 0.8, 340)
		return CGRect(x: (canvas.width - side) / 2, y: top + (space - side) / 2, width: side, height: side)
	}

	var formCube: CGRect {
		let side = Self.formCubeHeight * 1.12
		return CGRect(
			x: (canvas.width - side) / 2, y: insets.top + (Self.formCubeHeight - side) / 2 + Spacing.xs, width: side, height: side
		)
	}

	var mark: CGRect {
		let side = WelcomeScript.markWidth / CGFloat(2).squareRoot() * CubeStage.extentPerEdge
		return CGRect(x: hero.midX - side / 2, y: hero.midY - side / 2, width: side, height: side)
	}

	var exit: CGRect {
		CGRect(x: canvas.width / 2 - 24, y: timeFrame.minY - 118, width: 48, height: 48)
	}
}
