enum ClockScrambler {
	private static let cornerTurns = ["UR", "DR", "DL", "UL"]
	private static let sharedTurns = ["U", "R", "D", "L", "ALL"]

	static func generate(using random: inout some RandomNumberGenerator) -> String {
		var moves: [String] = []
		for name in cornerTurns + sharedTurns {
			moves.append(turn(name, using: &random))
		}
		moves.append("y2")
		for name in sharedTurns {
			moves.append(turn(name, using: &random))
		}
		return moves.joined(separator: " ")
	}

	private static func turn(_ name: String, using random: inout some RandomNumberGenerator) -> String {
		let amount = random.int(12) - 5
		return "\(name)\(abs(amount))\(amount >= 0 ? "+" : "-")"
	}
}
