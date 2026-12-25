enum ScrambleFormat {
	private static let joiner = "\u{2060}"

	static func display(_ scramble: String, typeID: String) -> String {
		let moves = scramble.split(separator: " ")
		let startsRows = typeID == "minx"
		return moves.indices.reduce(into: "") { text, index in
			text += moves[index].map(String.init).joined(separator: joiner)
			guard index != moves.indices.last else { return }
			text += startsRows && moves[index].hasPrefix("U") ? "\n" : " "
		}
	}

	static func speech(_ scramble: String) -> String {
		scramble.split(separator: " ")
			.map { $0.replacing("'", with: " prime").replacing("2", with: " 2") }
			.joined(separator: ", ")
	}
}
