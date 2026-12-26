struct StickerPuzzle: Sendable {
	let stickers: [Sticker]
	let turns: [Character: StickerTurns]

	func drawing(
		scramble: String,
		frontOnly: Bool,
		gap: Double,
		cornerRadius: Double
	) -> ScrambleDrawing? {
		var colors = stickers.map(\.color)
		for token in scramble.split(whereSeparator: \.isWhitespace) {
			guard let name = token.first, let turn = turns[name] else {
				return nil
			}
			switch token.dropFirst() {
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
