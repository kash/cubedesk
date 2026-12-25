import Foundation

enum WelcomeScript {
	static let scramble = LayerTurn.sequence("R2 U' F2 L D' B2 R U2 F' L2 D R' F U' B L' D2 F R U'", size: 3)
	static let solution = scramble.reversed().map(\.inverse)
	static let markWidth: CGFloat = 138
	static let holdTime: TimeInterval = 0.55
	static let rushTime: Float = 0.3

	static let scrambleDurations = scramble.indices.map { index in
		0.115 - 0.05 * sin(Float(index) / Float(scramble.count - 1) * .pi)
	}

	static let quickScrambleDurations = [Float](repeating: 0.03, count: scramble.count)

	static let solutionDurations = solution.indices.map { index in
		let progress = Float(index) / Float(solution.count - 1)
		return 0.09 + 0.2 * pow(1 - progress, 1.4)
	}

	static let fidget = LayerTurn.sequence("R U R' U'", size: 3)
}
