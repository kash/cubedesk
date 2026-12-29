import CoreGraphics

enum CubeDrawing {
	private static let faceGap = 0.1

	static func make(size: Int, scramble: String, frontOnly: Bool) -> ScrambleDrawing? {
		var stickers = CubeStickers(size: size)
		for token in scramble.split(whereSeparator: \.isWhitespace) {
			guard stickers.apply(token) else {
				return nil
			}
		}

		let cell = 1 / Double(size)
		var polygons: [ScrambleDrawing.Polygon] = []
		for (faceIndex, face) in CubeFaceLayout.all.enumerated() where !frontOnly || face.isFront {
			let left = Double(face.column) * (1 + faceGap)
			let top = Double(face.row) * (1 + faceGap)
			for row in 0..<size {
				for column in 0..<size {
					let bounds = CGRect(
						x: left + Double(column) * cell,
						y: top + Double(row) * cell,
						width: cell,
						height: cell
					)
					polygons.append(ScrambleDrawing.Polygon(
						points: [
							CGPoint(x: bounds.minX, y: bounds.minY),
							CGPoint(x: bounds.maxX, y: bounds.minY),
							CGPoint(x: bounds.maxX, y: bounds.maxY),
							CGPoint(x: bounds.minX, y: bounds.maxY),
						],
						color: stickers.colors[(faceIndex * size + row) * size + column]
					))
				}
			}
		}
		return ScrambleDrawing(polygons: polygons, gap: min(0.04, cell * 0.12), cornerRadius: cell * 0.08)
	}
}
