enum Cube333Scrambler {
	private static let topOrientations = ["", "Rw", "Rw2", "Rw'", "Fw", "Fw'"]
	private static let frontOrientations = ["", "Uw", "Uw2", "Uw'"]

	static func generateBlind(using random: inout some RandomNumberGenerator) -> String {
		let index = random.int(topOrientations.count * frontOrientations.count)
		let orientation = [
			topOrientations[index / frontOrientations.count],
			frontOrientations[index % frontOrientations.count],
		].filter { !$0.isEmpty }
		let axis = orientation.first.flatMap { move in ["U", "R", "F"].firstIndex { move.hasPrefix($0) } }
		return ([generate(using: &random, restrictedAxis: axis)] + orientation).joined(separator: " ")
	}

	static func generate(using random: inout some RandomNumberGenerator, restrictedAxis: Int? = nil) -> String {
		while true {
			let position = Cube333Position.random(using: &random)
			guard position != .solved, !Cube333Position.moves.contains(position),
				let path = Cube333Search.solve(position, restrictedAxis: restrictedAxis)
			else { continue }
			return path.reversed().map { Cube333Position.turns[$0].inverse.notation }.joined(separator: " ")
		}
	}
}
