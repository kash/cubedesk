extension TwoPhaseCube {
	private static let cornerFacelets = [
		[8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11],
		[29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51],
	]
	private static let edgeFacelets = [
		[5, 10], [7, 19], [3, 37], [1, 46], [32, 16], [28, 25],
		[30, 43], [34, 52], [23, 12], [21, 41], [50, 39], [48, 14],
	]

	init?(facelets: [Int]) {
		var faces = [Int](repeating: 0, count: 6)
		for face in 0..<6 {
			faces[facelets[face * 9 + 4]] = face
		}
		let colors = facelets.map { faces[$0] }
		self = .solved

		for (position, slots) in Self.cornerFacelets.enumerated() {
			let stickers = slots.map { colors[$0] }
			guard
				let twist = stickers.firstIndex(where: { $0 % 3 == 0 }),
				let corner = Self.cornerFacelets.firstIndex(where: { slots in
					(0..<3).allSatisfy { slots[$0] / 9 == stickers[($0 + twist) % 3] }
				})
			else {
				return nil
			}
			corners[position] = UInt8(corner | twist << 4)
		}

		for (position, slots) in Self.edgeFacelets.enumerated() {
			let stickers = slots.map { colors[$0] }
			if let edge = Self.edgeFacelets.firstIndex(where: { $0.map { $0 / 9 } == stickers }) {
				edges[position] = UInt8(edge)
			} else if let edge = Self.edgeFacelets.firstIndex(where: { $0.reversed().map { $0 / 9 } == stickers }) {
				edges[position] = UInt8(edge | 0x10)
			} else {
				return nil
			}
		}
	}
}
