struct StickerPuzzle: Sendable {
	let stickers: [Sticker]
	let turns: [String: StickerTurns]

	func drawing(
		scramble: String,
		frontOnly: Bool,
		gap: Double,
		cornerRadius: Double
	) -> ScrambleDrawing? {
		var colors = stickers.map(\.color)
		for token in scramble.split(whereSeparator: \.isWhitespace) {
			let name = token.prefix(while: \.isLetter)
			guard let turn = turns[String(name)] else { return nil }
			switch token[name.endIndex...] {
			case "": turn.apply(1, to: &colors)
			case "2", "'": turn.apply(2, to: &colors)
			case "2'": turn.apply(4, to: &colors)
			default: return nil
			}
		}

		let polygons = zip(stickers, colors)
			.filter { !frontOnly || $0.0.isFront }
			.map { ScrambleDrawing.Polygon(points: $0.polygon, color: $1) }
		return ScrambleDrawing(polygons: polygons, gap: gap, cornerRadius: cornerRadius)
	}
}
