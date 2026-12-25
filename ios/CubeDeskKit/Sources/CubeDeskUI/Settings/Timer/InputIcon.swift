import CubeDeskCore
import SwiftUI

struct InputIcon: View {
	let input: DeviceSettings.TimerInput

	var body: some View {
		Canvas { context, size in
			let side = min(size.width, size.height)
			context.translateBy(x: (size.width - side) / 2, y: (size.height - side) / 2)
			context.scaleBy(x: side / 32, y: side / 32)

			let touch = input == .touch
			let center = touch ? CGPoint(x: 7.45, y: 24.25) : CGPoint(x: 6.95, y: 24.35)
			var device = context
			device.clip(to: circle(center, radius: touch ? 8.67 : 8.54), options: .inverse)
			switch input {
			case .touch: drawPhone(in: &device)
			case .smartCube: drawCube(in: &device)
			case .smartTimer: drawTimer(in: &device)
			}
			context.drawLayer { badge in
				badge.fill(circle(center, radius: touch ? 6.86 : 6.87), with: .foreground)
				badge.blendMode = .destinationOut
				if touch {
					drawHand(in: &badge)
				} else {
					drawBluetooth(in: &badge, at: center)
				}
			}
		}
		.accessibilityHidden(true)
	}

	private func circle(_ center: CGPoint, radius: CGFloat) -> Path {
		Path(ellipseIn: CGRect(x: center.x - radius, y: center.y - radius, width: 2 * radius, height: 2 * radius))
	}

	private func drawPhone(in context: inout GraphicsContext) {
		let body = Path(roundedRect: CGRect(x: 8.35, y: 2.3, width: 18.85, height: 26.9), cornerRadius: 4.1)
		let camera = Path(roundedRect: CGRect(x: 14.82, y: 4.99, width: 5.9, height: 1.8), cornerRadius: 0.9)
		context.stroke(body, with: .foreground, lineWidth: 2.1)
		context.fill(camera, with: .foreground)
	}

	private func drawHand(in context: inout GraphicsContext) {
		context.translateBy(x: 2.13, y: 18.1)
		context.scaleBy(x: 0.365, y: 0.365)
		context.translateBy(x: 12, y: 16)
		context.rotate(by: .degrees(-19))
		context.translateBy(x: -12, y: -16)

		var hand = Path()
		hand.move(to: CGPoint(x: 9.1, y: 18.8))
		hand.addLine(to: CGPoint(x: 9.1, y: 7.16))
		hand.addArc(center: CGPoint(x: 11.52, y: 7.16), radius: 2.42, startAngle: .degrees(180), endAngle: .degrees(360), clockwise: false)
		hand.addLine(to: CGPoint(x: 13.94, y: 13.5))
		hand.addLine(to: CGPoint(x: 20.42, y: 14.94))
		hand.addQuadCurve(to: CGPoint(x: 23.65, y: 19.7), control: CGPoint(x: 23.91, y: 15.82))
		hand.addLine(to: CGPoint(x: 23.15, y: 24.82))
		hand.addCurve(to: CGPoint(x: 18.12, y: 29.25), control1: CGPoint(x: 22.89, y: 27.4), control2: CGPoint(x: 20.7, y: 29.32))
		hand.addLine(to: CGPoint(x: 12.8, y: 29.25))
		hand.addQuadCurve(to: CGPoint(x: 7.67, y: 26), control: CGPoint(x: 9.85, y: 29.25))
		hand.addLine(to: CGPoint(x: 3, y: 19.8))
		hand.addCurve(to: CGPoint(x: 6.65, y: 16.78), control1: CGPoint(x: 1.37, y: 17.64), control2: CGPoint(x: 4.11, y: 14.78))
		hand.closeSubpath()
		context.fill(hand, with: .color(.black))
	}

	private func drawBluetooth(in context: inout GraphicsContext, at center: CGPoint) {
		context.translateBy(x: center.x, y: center.y)
		context.scaleBy(x: 0.89, y: 0.89)
		var mark = Path()
		mark.addLines([
			CGPoint(x: -3.25, y: -3.15), CGPoint(x: 2.85, y: 2.35), CGPoint(x: 0, y: 5),
			CGPoint(x: 0, y: -5), CGPoint(x: 2.85, y: -2.35), CGPoint(x: -3.25, y: 3.15),
		])
		context.stroke(mark, with: .color(.black), style: StrokeStyle(lineWidth: 1.65, lineCap: .round, lineJoin: .round))
	}

	private func drawCube(in context: inout GraphicsContext) {
		context.translateBy(x: 2, y: -0.35)
		context.scaleBy(x: 0.955, y: 0.955)
		let width: CGFloat = hypot(6.8, 3.8)
		let x = 6.8 / width
		let y = 3.8 / width

		func face(_ transform: CGAffineTransform, height: CGFloat, opacity: Double) {
			var tiles = Path()
			for column in 0..<2 {
				for row in 0..<2 {
					let cell = CGRect(x: CGFloat(column) * width, y: CGFloat(row) * height, width: width, height: height)
					tiles.addRoundedRect(in: cell.insetBy(dx: 0.775, dy: 0.775), cornerSize: CGSize(width: 1.58, height: 1.58))
				}
			}
			var side = context
			side.opacity = opacity
			side.fill(tiles.applying(transform), with: .foreground)
		}

		face(CGAffineTransform(a: -x, b: y, c: x, d: y, tx: 16, ty: 1), height: width, opacity: 1)
		face(CGAffineTransform(a: -x, b: -y, c: 0, d: 1, tx: 16, ty: 16.2), height: 7.6, opacity: 0.78)
		face(CGAffineTransform(a: x, b: -y, c: 0, d: 1, tx: 16, ty: 16.2), height: 7.6, opacity: 0.55)
	}

	private func drawTimer(in context: inout GraphicsContext) {
		context.translateBy(x: 0, y: -7.25)
		var body = Path()
		body.move(to: CGPoint(x: 12.15, y: 14.25))
		body.addLine(to: CGPoint(x: 19.85, y: 14.25))
		body.addQuadCurve(to: CGPoint(x: 22.4, y: 14.72), control: CGPoint(x: 21.2, y: 14.25))
		body.addLine(to: CGPoint(x: 28.82, y: 17.15))
		body.addQuadCurve(to: CGPoint(x: 30.34, y: 20.22), control: CGPoint(x: 30.9, y: 17.94))
		body.addLine(to: CGPoint(x: 29.25, y: 24.9))
		body.addQuadCurve(to: CGPoint(x: 26.14, y: 26.73), control: CGPoint(x: 28.68, y: 27.5))
		body.addLine(to: CGPoint(x: 20.76, y: 25.12))
		body.addQuadCurve(to: CGPoint(x: 18.4, y: 24.77), control: CGPoint(x: 19.64, y: 24.77))
		body.addLine(to: CGPoint(x: 13.6, y: 24.77))
		body.addQuadCurve(to: CGPoint(x: 11.24, y: 25.12), control: CGPoint(x: 12.36, y: 24.77))
		body.addLine(to: CGPoint(x: 5.86, y: 26.73))
		body.addQuadCurve(to: CGPoint(x: 2.75, y: 24.9), control: CGPoint(x: 3.32, y: 27.5))
		body.addLine(to: CGPoint(x: 1.66, y: 20.22))
		body.addQuadCurve(to: CGPoint(x: 3.18, y: 17.15), control: CGPoint(x: 1.1, y: 17.94))
		body.addLine(to: CGPoint(x: 9.6, y: 14.72))
		body.addQuadCurve(to: CGPoint(x: 12.15, y: 14.25), control: CGPoint(x: 10.8, y: 14.25))
		body.closeSubpath()
		context.stroke(body, with: .foreground, lineWidth: 1.85)

		let pad = Path(roundedRect: CGRect(x: -2.65, y: -2.92, width: 5.3, height: 5.85), cornerRadius: 1.55)
		for sign: CGFloat in [-1, 1] {
			var side = context
			side.translateBy(x: 16 + sign * 8.6, y: 20.77)
			side.rotate(by: .degrees(Double(sign) * 16))
			side.fill(pad, with: .foreground)
			context.fill(circle(CGPoint(x: 16 + sign * 1.55, y: 22.55), radius: 0.68), with: .foreground)
		}
		let display = Path(roundedRect: CGRect(x: 12.5, y: 17, width: 7, height: 3.85), cornerRadius: 1.05)
		context.fill(display, with: .foreground)
	}
}
