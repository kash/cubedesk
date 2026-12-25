import SwiftUI
import UIKit

final class SolveTraceView: UIView {
	struct Shape: Equatable {
		var above: CGPoint?
		var here: CGPoint?
		var below: CGPoint?
		var average: CGFloat?
	}

	enum Dot {
		case plain, newest, best

		var size: CGFloat { self == .plain ? 7 : 10 }

		var color: UIColor {
			switch self {
			case .plain: UIColor(white: 0.62, alpha: 1)
			case .newest: .white
			case .best: UIColor(Palette.best)
			}
		}
	}

	private static let gap: CGFloat = 3
	private static let lineColor = UIColor(white: 1, alpha: 0.3).cgColor

	private let guide = CALayer()
	private let upper = CAShapeLayer()
	private let lower = CAShapeLayer()
	private let dot = CALayer()
	private(set) var shape = Shape()
	private var style = Dot.plain
	private var isLit = false

	override init(frame: CGRect) {
		super.init(frame: frame)
		isUserInteractionEnabled = false
		clipsToBounds = true
		let still: [String: any CAAction] = [
			"position": NSNull(), "bounds": NSNull(), "path": NSNull(), "hidden": NSNull(), "backgroundColor": NSNull(),
			"cornerRadius": NSNull(), "strokeColor": NSNull(), "transform": NSNull(),
		]
		guide.backgroundColor = UIColor(white: 1, alpha: 0.07).cgColor
		for line in [upper, lower] {
			line.strokeColor = Self.lineColor
			line.fillColor = nil
			line.lineWidth = 1.5
		}
		for layer in [guide, upper, lower, dot] {
			layer.actions = still
			self.layer.addSublayer(layer)
		}
	}

	required init?(coder: NSCoder) {
		nil
	}

	func show(_ shape: Shape, dot style: Dot = .plain) {
		if shape == self.shape, style == self.style { return }
		self.shape = shape
		self.style = style
		draw()
	}

	func setLit(_ isLit: Bool, animated: Bool) {
		if isLit == self.isLit { return }
		self.isLit = isLit
		CATransaction.begin()
		CATransaction.setAnimationDuration(isLit || !animated ? 0 : 0.3)
		dot.actions = ["position": NSNull(), "bounds": NSNull()]
		paintDot()
		CATransaction.commit()
	}

	override func layoutSubviews() {
		super.layoutSubviews()
		placeGuide()
	}

	private func draw() {
		placeGuide()
		dot.isHidden = shape.here == nil
		let radius = style.size / 2 + Self.gap
		if let here = shape.here {
			dot.bounds.size = CGSize(width: style.size, height: style.size)
			dot.cornerRadius = style.size / 2
			dot.position = here
			upper.path = shape.above.map { Self.line(from: $0, to: here, stopping: radius) }
			lower.path = shape.below.map { Self.line(from: $0, to: here, stopping: radius) }
		} else {
			upper.path = shape.above.flatMap { above in
				shape.below.map { Self.line(from: above, to: $0, stopping: 0) }
			}
			lower.path = nil
		}
		paintDot()
	}

	private func paintDot() {
		dot.backgroundColor = isLit && style == .plain ? UIColor.white.cgColor : style.color.cgColor
		let scale = isLit ? (style == .plain ? 1.6 : 1.25) : 1
		dot.transform = CATransform3DMakeScale(scale, scale, 1)
	}

	private func placeGuide() {
		guide.isHidden = shape.average == nil
		let width = 1 / max(traitCollection.displayScale, 1)
		if let average = shape.average {
			guide.frame = CGRect(x: average.rounded(), y: 0, width: width, height: bounds.height)
		}
	}

	private static func line(from start: CGPoint, to end: CGPoint, stopping radius: CGFloat) -> CGPath {
		let length = hypot(end.x - start.x, end.y - start.y)
		let path = CGMutablePath()
		if length <= radius { return path }
		let reach = (length - radius) / length
		path.move(to: start)
		path.addLine(to: CGPoint(x: start.x + (end.x - start.x) * reach, y: start.y + (end.y - start.y) * reach))
		return path
	}
}

extension SolveTraceView {
	func move(from old: Shape) {
		if old == shape { return }
		let new = shape
		let current = (upper.path, lower.path, dot.position)
		self.shape = old
		draw()
		let previous = (upper.path, lower.path, dot.position)
		self.shape = new
		draw()
		animate(upper, "path", from: previous.0, to: current.0)
		animate(lower, "path", from: previous.1, to: current.1)
		if old.here != nil, new.here != nil {
			animate(dot, "position", from: previous.2, to: current.2)
		} else if new.here != nil {
			animate(dot, "transform.scale", from: 0, to: 1)
		}
	}

	func leadToArrival() {
		reveal(upper, "strokeStart", from: 1, to: 0)
	}

	func arrive() {
		reveal(lower, "strokeEnd", from: 0, to: 1)
		let pop = CASpringAnimation(keyPath: "transform.scale")
		pop.fromValue = 0.01
		pop.toValue = 1
		pop.damping = 16
		pop.stiffness = 320
		pop.mass = 1
		pop.duration = pop.settlingDuration
		pop.beginTime = CACurrentMediaTime() + 0.42
		pop.fillMode = .backwards
		dot.add(pop, forKey: "arrive")
		guard let here = shape.here else { return }
		let ring = CALayer()
		ring.bounds.size = CGSize(width: style.size, height: style.size)
		ring.cornerRadius = style.size / 2
		ring.position = here
		ring.backgroundColor = style.color.cgColor
		ring.opacity = 0
		layer.insertSublayer(ring, below: dot)
		let grow = CABasicAnimation(keyPath: "transform.scale")
		grow.fromValue = 1
		grow.toValue = 4.2
		let fade = CABasicAnimation(keyPath: "opacity")
		fade.fromValue = 0.45
		fade.toValue = 0
		let pulse = CAAnimationGroup()
		pulse.animations = [grow, fade]
		pulse.duration = 0.7
		pulse.beginTime = CACurrentMediaTime() + 0.5
		pulse.timingFunction = CAMediaTimingFunction(name: .easeOut)
		CATransaction.begin()
		CATransaction.setCompletionBlock { ring.removeFromSuperlayer() }
		ring.add(pulse, forKey: "pulse")
		CATransaction.commit()
	}

	private func reveal(_ line: CAShapeLayer, _ key: String, from: CGFloat, to: CGFloat) {
		let stroke = CABasicAnimation(keyPath: key)
		stroke.fromValue = from
		stroke.toValue = to
		stroke.duration = 0.3
		stroke.beginTime = CACurrentMediaTime() + 0.15
		stroke.fillMode = .backwards
		stroke.timingFunction = CAMediaTimingFunction(name: .easeInEaseOut)
		line.add(stroke, forKey: "reveal")
	}

	private func animate(_ layer: CALayer, _ key: String, from: Any?, to: Any?) {
		guard let from, let to else { return }
		let move = CASpringAnimation(perceptualDuration: 0.4, bounce: 0)
		move.keyPath = key
		move.fromValue = from
		move.toValue = to
		move.duration = move.settlingDuration
		layer.add(move, forKey: "move")
	}
}
