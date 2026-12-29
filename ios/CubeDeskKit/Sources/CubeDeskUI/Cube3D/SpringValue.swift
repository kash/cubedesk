import Foundation

struct SpringValue {
	var value: Float
	var target: Float
	private(set) var velocity: Float = 0
	var response: Float
	var damping: Float

	init(_ value: Float, response: Float = 0.6, damping: Float = 1) {
		self.value = value
		target = value
		self.response = response
		self.damping = damping
	}

	var isSettled: Bool {
		abs(value - target) < 0.0002 * max(1, abs(target)) && abs(velocity) < 0.002 * max(1, abs(target))
	}

	mutating func snap(to value: Float) {
		self.value = value
		target = value
		velocity = 0
	}

	mutating func nudge(_ impulse: Float) {
		velocity += impulse
	}

	mutating func advance(by time: Float) {
		if isSettled {
			value = target
			velocity = 0
			return
		}
		let frequency = 2 * Float.pi / max(response, 0.001)
		let offset = value - target
		if damping >= 1 {
			let decay = exp(-frequency * time)
			let slope = velocity + frequency * offset
			value = target + (offset + slope * time) * decay
			velocity = (velocity - frequency * slope * time) * decay
		} else {
			let decay = exp(-damping * frequency * time)
			let damped = frequency * (1 - damping * damping).squareRoot()
			let sine = (velocity + damping * frequency * offset) / damped
			let cosTerm = cos(damped * time)
			let sinTerm = sin(damped * time)
			let displacement = decay * (offset * cosTerm + sine * sinTerm)
			velocity = decay * (sine * damped * cosTerm - offset * damped * sinTerm) - damping * frequency * displacement
			value = target + displacement
		}
	}
}
