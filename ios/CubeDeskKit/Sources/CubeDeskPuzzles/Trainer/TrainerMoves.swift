import Foundation

package enum TrainerMoves {
	package static func cubeSize(for eventType: String) -> Int? {
		switch eventType {
		case "222", "222oh": 2
		case "333", "333oh", "333bl", "333mirror": 3
		case "444": 4
		case "555": 5
		case "666": 6
		case "777": 7
		default: nil
		}
	}

	package static func inverse(_ solution: String) -> String? {
		let moves = solution
			.replacingOccurrences(of: "’", with: "'")
			.replacingOccurrences(of: "`", with: "'")
			.split { $0.isWhitespace || "()[]".contains($0) }
		guard !moves.isEmpty, moves.allSatisfy({
			$0.wholeMatch(of: /(?:[1-9]?[URFDLBurfdlb]w?|[xyzMES])2?'?/) != nil
		}) else { return nil }
		return moves.reversed().map { move in
			if move.hasSuffix("'") { return String(move.dropLast()) }
			if move.hasSuffix("2") { return String(move) }
			return move + "'"
		}.joined(separator: " ")
	}
}

extension CubeStickers {
	mutating func applyTrainerMove(_ move: Substring) -> Bool {
		let suffix = move.suffix(1)
		let reversed: Substring = suffix == "2" ? "2" : suffix == "'" ? "" : "'"
		let name = suffix == "2" || suffix == "'" ? move.dropLast() : move
		let amount: Substring = name == move ? "" : suffix

		func turn(_ face: String, _ depth: Int, _ amount: Substring) -> Substring {
			let prefix = depth == 1 ? face : "\(depth)\(face)w"
			return (prefix + amount)[...]
		}

		if let pair = ["x": ("R", "L"), "y": ("U", "D"), "z": ("F", "B")][name] {
			return apply(turn(pair.0, size - 1, amount)) && apply(turn(pair.1, 1, reversed))
		}
		if let face = ["M": "L", "E": "D", "S": "F"][name] {
			return size > 2 && apply(turn(face, size - 1, amount)) && apply(turn(face, 1, reversed))
		}

		let depth = name.first?.wholeNumberValue
		guard let face = name.first(where: \.isLetter) else { return false }
		if name.hasSuffix("w") || (face.isLowercase && size == 3 && depth == nil) {
			return apply(turn(face.uppercased(), depth ?? 2, amount))
		}
		if face.isLowercase || depth != nil {
			let layer = depth ?? 2
			return apply(turn(face.uppercased(), layer, amount))
				&& (layer == 1 || apply(turn(face.uppercased(), layer - 1, reversed)))
		}
		return apply(move)
	}
}
