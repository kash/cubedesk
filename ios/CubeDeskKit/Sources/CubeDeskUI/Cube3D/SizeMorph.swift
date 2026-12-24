import simd

@MainActor
struct SizeMorph {
	private static let duration: Float = 0.34
	private static let spread: Float = 0.24

	let incoming: CubeLattice
	let outgoing: CubeLattice
	private let startingScales: [Float]
	private var elapsed: Float = 0

	init(from outgoing: CubeLattice, to incoming: CubeLattice) {
		self.outgoing = outgoing
		self.incoming = incoming
		startingScales = outgoing.cubelets.map(\.scale)
		for cubelet in incoming.cubelets {
			cubelet.scale = 0
			cubelet.place()
		}
	}

	mutating func advance(by time: Float) -> Bool {
		elapsed += time
		for (cubelet, start) in zip(outgoing.cubelets, startingScales) {
			cubelet.scale = start * (1 - eased(cubelet, in: outgoing, lag: 0))
			cubelet.place()
		}
		for cubelet in incoming.cubelets {
			cubelet.scale = eased(cubelet, in: incoming, lag: 0.05)
			cubelet.place()
		}
		return elapsed >= Self.duration + Self.spread + 0.05
	}

	private func eased(_ cubelet: Cubelet, in lattice: CubeLattice, lag: Float) -> Float {
		let place = SIMD3<Float>(cubelet.home) / Float(max(lattice.size - 1, 1))
		let distance = (3 - place.x - place.y - place.z) / 6
		let progress = simd_clamp((elapsed - lag - distance * Self.spread) / Self.duration, 0, 1)
		return 1 - pow(1 - progress, 3)
	}
}
