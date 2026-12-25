import SwiftUI

struct Confetti: View {
	let bursts: Int
	var origins = [UnitPoint(x: 0.1, y: 0.46), UnitPoint(x: 0.5, y: 0.4), UnitPoint(x: 0.9, y: 0.46)]
	var amount: Float = 1
	@Environment(\.accessibilityReduceMotion) private var reduceMotion

	var body: some View {
		ConfettiEmitter(bursts: reduceMotion ? 0 : bursts, origins: origins, amount: amount)
			.allowsHitTesting(false)
			.accessibilityHidden(true)
	}
}

private struct ConfettiEmitter: UIViewRepresentable {
	let bursts: Int
	let origins: [UnitPoint]
	let amount: Float

	func makeUIView(context: Context) -> ConfettiView {
		ConfettiView(bursts: bursts)
	}

	func updateUIView(_ view: ConfettiView, context: Context) {
		view.show(bursts: bursts, from: origins, amount: amount)
	}
}

final class ConfettiView: UIView {
	private static let lifetime = 3.2
	private var bursts: Int

	init(bursts: Int) {
		self.bursts = bursts
		super.init(frame: .zero)
		isUserInteractionEnabled = false
	}

	required init?(coder: NSCoder) {
		nil
	}

	func show(bursts: Int, from origins: [UnitPoint], amount: Float) {
		guard bursts != self.bursts else { return }
		self.bursts = bursts
		if bursts > 0 { burst(from: origins, amount: amount) }
	}

	private func burst(from origins: [UnitPoint], amount: Float) {
		for origin in origins {
			let emitter = CAEmitterLayer()
			emitter.emitterPosition = CGPoint(x: bounds.width * origin.x, y: bounds.height * origin.y)
			emitter.emitterShape = .point
			emitter.birthRate = 0
			emitter.beginTime = CACurrentMediaTime()
			emitter.emitterCells = Self.colors.map(Self.cell)
			layer.addSublayer(emitter)
			let puff = CABasicAnimation(keyPath: #keyPath(CAEmitterLayer.birthRate))
			puff.fromValue = amount
			puff.toValue = amount
			puff.duration = 0.14
			emitter.add(puff, forKey: "puff")
			Task {
				try? await Task.sleep(for: .seconds(Self.lifetime + 1))
				emitter.removeFromSuperlayer()
			}
		}
	}

	private static let colors = [
		Palette.white, Palette.green, Palette.red, Palette.blue, Palette.orange, Palette.yellow,
	]

	private static let sticker: CGImage? = {
		let size = CGSize(width: 22, height: 22)
		return UIGraphicsImageRenderer(size: size).image { context in
			UIColor.white.setFill()
			UIBezierPath(roundedRect: CGRect(origin: .zero, size: size), cornerRadius: 5).fill()
		}.cgImage
	}()

	private static func cell(_ color: Color) -> CAEmitterCell {
		let cell = CAEmitterCell()
		cell.contents = sticker
		cell.color = UIColor(color).cgColor
		cell.birthRate = 90
		cell.lifetime = Float(lifetime)
		cell.lifetimeRange = 0.6
		cell.velocity = 460
		cell.velocityRange = 220
		cell.emissionLongitude = -.pi / 2
		cell.emissionRange = .pi * 0.62
		cell.yAcceleration = 620
		cell.spin = 3
		cell.spinRange = 9
		cell.scale = 0.16
		cell.scaleRange = 0.08
		cell.alphaSpeed = -0.36
		return cell
	}
}
