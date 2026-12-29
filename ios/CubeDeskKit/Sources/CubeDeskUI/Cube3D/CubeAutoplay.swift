import Foundation
import simd

@MainActor
final class CubeAutoplay {
	private var elapsed: Float = 0
	private var spinStart = Float.random(in: 2.5...4)
	private var spinDuration: Float = 1.65
	private var turnDelay: Float = 0.18
	private var turnsLeft = 3
	private var lastAxis: CubeAxis?

	private(set) var rotation = CubeAngle.rotation(yaw: CubeAngle.resting.yaw, pitch: CubeAngle.resting.pitch)
	private(set) var lift: Float = 0

	func advance(by time: Float, size: Int, queue: CubeTurnQueue?) {
		elapsed += time
		if elapsed >= spinStart + spinDuration {
			spinStart = elapsed + .random(in: 4...7)
			spinDuration = .random(in: 1.45...1.95)
		}
		let progress = max(0, (elapsed - spinStart) / spinDuration)
		let spin = progress * progress * (3 - 2 * progress)
		let bank = sin(.pi * progress)
		let yaw = CubeAngle.resting.yaw - elapsed * 0.53 - 2 * .pi * spin
		let pitch = CubeAngle.resting.pitch + sin(elapsed * 1.2) * 0.21 - bank * 0.24
		let roll = sin(elapsed * 1.6) * 0.12 + bank * 0.32
		rotation = simd_quatf(angle: roll, axis: SIMD3(0, 0, 1)) * CubeAngle.rotation(yaw: yaw, pitch: pitch)
		lift = sin(elapsed * 2) * 0.03 + bank * 0.04

		turnDelay -= time
		guard let queue, !queue.isBusy, turnDelay <= 0, bank < 0.8 else { return }
		let axes: [CubeAxis] = [.x, .y, .z]
		guard let axis = axes.filter({ $0 != lastAxis }).randomElement() else { return }
		lastAxis = axis
		let width = Int.random(in: 1...(size / 2))
		let layers = Bool.random() ? 0...(width - 1) : (size - width)...(size - 1)
		let amount = Int.random(in: 1...5) == 1 ? 2 : 1
		let turn = LayerTurn(axis: axis, layers: layers, quarterTurns: Bool.random() ? amount : -amount)
		let duration = Float.random(in: 0.29...0.5) * (amount == 2 ? 1.45 : 1)
		queue.add([turn], durations: [duration], completion: nil)
		turnDelay = duration
		turnsLeft -= 1
		if turnsLeft == 0 {
			turnDelay += .random(in: 0.35...0.85)
			turnsLeft = .random(in: 2...5)
		}
	}
}
