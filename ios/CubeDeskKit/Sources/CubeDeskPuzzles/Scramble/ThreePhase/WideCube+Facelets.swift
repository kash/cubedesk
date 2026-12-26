extension WideCube {
	private static let centerFacelets = [
		5, 6, 10, 9, 53, 54, 58, 57, 37, 38, 42, 41, 85, 86, 90, 89, 21, 22, 26, 25, 69, 70, 74, 73,
	]
	private static let cornerFacelets = [
		[15, 16, 35], [12, 32, 67], [0, 64, 83], [3, 80, 19],
		[51, 47, 28], [48, 79, 44], [60, 95, 76], [63, 31, 92],
	]
	private static let edgeFacelets = [
		[13, 33], [4, 65], [2, 81], [11, 17], [61, 94], [52, 78], [50, 46], [59, 30],
		[75, 40], [68, 87], [27, 88], [20, 39], [34, 14], [66, 8], [82, 1], [18, 7],
		[93, 62], [77, 56], [45, 49], [29, 55], [36, 71], [91, 72], [84, 23], [43, 24],
	]
	private static let mergedFacelets = [[1, 2], [4, 8], [7, 11], [13, 14], [5, 6, 9, 10]]
	private static let reducedFacelets = [0, 1, 3, 4, 5, 7, 12, 13, 15]

	var facelets: [Int] {
		var facelets = [Int](repeating: 0, count: 96)
		for index in 0..<24 {
			facelets[Self.centerFacelets[index]] = Int(centers[index])
			for side in 0..<2 {
				facelets[Self.edgeFacelets[index][side]] = Self.edgeFacelets[Int(edges[index])][side] / 16
			}
		}
		for index in 0..<8 {
			let corner = Int(corners[index] & 0xf)
			let twist = Int(corners[index] >> 4)
			for side in 0..<3 {
				facelets[Self.cornerFacelets[index][(side + twist) % 3]] = Self.cornerFacelets[corner][side] / 16
			}
		}
		return facelets
	}

	var isSolved: Bool {
		let facelets = facelets
		return facelets.indices.allSatisfy { facelets[$0] == facelets[$0 / 16 * 16] }
	}

	var reduced: TwoPhaseCube? {
		let facelets = facelets
		for face in 0..<6 {
			for group in Self.mergedFacelets {
				guard group.allSatisfy({ facelets[face * 16 + $0] == facelets[face * 16 + group[0]] }) else {
					return nil
				}
			}
		}
		return TwoPhaseCube(facelets: (0..<54).map { facelets[$0 / 9 * 16 + Self.reducedFacelets[$0 % 9]] })
	}
}
