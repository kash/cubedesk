extension CubeState {
	private static let cornerFacelets = [
		[8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11],
		[29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51],
	]
	private static let edgeFacelets = [
		[5, 10], [7, 19], [3, 37], [1, 46], [32, 16], [28, 25],
		[30, 43], [34, 52], [23, 12], [21, 41], [50, 39], [48, 14],
	]

	public init?(facelets: String) {
		self.init(faces: facelets.compactMap(CubeFace.init(letter:)))
	}

	public init?(faces: [CubeFace]) {
		guard faces.count == 54, CubeFace.allCases.allSatisfy({ faces[$0.rawValue * 9 + 4] == $0 }) else {
			return nil
		}

		var cornerPermutation: [Int] = []
		var cornerOrientation: [Int] = []
		for position in Self.cornerFacelets {
			let colors = position.map { faces[$0].rawValue }
			guard let piece = Self.findPiece(colors, in: Self.cornerFacelets) else { return nil }
			cornerPermutation.append(piece.index)
			cornerOrientation.append(piece.orientation)
		}

		var edgePermutation: [Int] = []
		var edgeOrientation: [Int] = []
		for position in Self.edgeFacelets {
			let colors = position.map { faces[$0].rawValue }
			guard let piece = Self.findPiece(colors, in: Self.edgeFacelets) else { return nil }
			edgePermutation.append(piece.index)
			edgeOrientation.append(piece.orientation)
		}

		self.init(
			cornerPermutation: cornerPermutation,
			cornerOrientation: cornerOrientation,
			edgePermutation: edgePermutation,
			edgeOrientation: edgeOrientation
		)
	}

	public var faces: [CubeFace] {
		var faces = (0..<54).map { CubeFace.allCases[$0 / 9] }
		for (index, position) in Self.cornerFacelets.enumerated() {
			let piece = Self.cornerFacelets[Int(cornerPermutation[index])]
			for sticker in 0..<3 {
				let facelet = position[(sticker + Int(cornerOrientation[index])) % 3]
				faces[facelet] = CubeFace.allCases[piece[sticker] / 9]
			}
		}
		for (index, position) in Self.edgeFacelets.enumerated() {
			let piece = Self.edgeFacelets[Int(edgePermutation[index])]
			for sticker in 0..<2 {
				let facelet = position[(sticker + Int(edgeOrientation[index])) % 2]
				faces[facelet] = CubeFace.allCases[piece[sticker] / 9]
			}
		}
		return faces
	}

	public var facelets: String { String(faces.map(\.letter)) }

	private static func findPiece(_ colors: [Int], in pieces: [[Int]]) -> (index: Int, orientation: Int)? {
		for (index, piece) in pieces.enumerated() {
			for orientation in colors.indices {
				let matches = piece.indices.allSatisfy {
					colors[($0 + orientation) % colors.count] == piece[$0] / 9
				}
				if matches { return (index, orientation) }
			}
		}
		return nil
	}
}
