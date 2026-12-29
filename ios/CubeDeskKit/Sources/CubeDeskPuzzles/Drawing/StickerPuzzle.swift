struct StickerPuzzle: Sendable {
	let stickers: [Sticker]
	let turns: [String: StickerTurns]

	func drawing(
		scramble: String,
		frontOnly: Bool,
		gap: Double,
		cornerRadius: Double,
		amount: (Substring) -> Int? = thirdTurns
	) -> ScrambleDrawing? {
		var colors = stickers.map(\.color)
		for token in scramble.split(whereSeparator: \.isWhitespace) {
			let name = token.prefix(while: \.isLetter)
			guard let turn = turns[String(name)], let count = amount(token) else { return nil }
			turn.apply(count, to: &colors)
		}

		let polygons = zip(stickers, colors)
			.filter { !frontOnly || $0.0.isFront }
			.map { ScrambleDrawing.Polygon(points: $0.polygon, color: $1) }
		return ScrambleDrawing(polygons: polygons, gap: gap, cornerRadius: cornerRadius)
	}

	private static func thirdTurns(_ token: Substring) -> Int? {
		switch token.drop(while: \.isLetter) {
		case "", "2'": 1
		case "2", "'": 2
		default: nil
		}
	}
}
