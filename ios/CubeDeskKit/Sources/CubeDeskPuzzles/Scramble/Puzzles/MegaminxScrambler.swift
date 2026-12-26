enum MegaminxScrambler {
	private static let lineCount = 7
	private static let turnsPerLine = 10

	static func generate(using random: inout some RandomNumberGenerator) -> String {
		var moves: [String] = []
		for _ in 0..<lineCount {
			var isClockwise = true
			for turn in 0..<turnsPerLine {
				isClockwise = random.int(2) == 0
				moves.append((turn % 2 == 0 ? "R" : "D") + (isClockwise ? "++" : "--"))
			}
			moves.append(isClockwise ? "U" : "U'")
		}
		return moves.joined(separator: " ")
	}
}
