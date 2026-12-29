enum SkewbScrambler {
	private static let search: ShortSearch = {
		let faces = ["U", "L", "F", "R", "B", "D"]
		let corners = [
			"ULB", "UBR", "URF", "UFL", "LBU", "LUF", "LFD", "LDB",
			"FLU", "FUR", "FRD", "FDL", "RFU", "RUB", "RBD", "RDF",
			"BRU", "BUL", "BLD", "BDR", "DLF", "DFR", "DRB", "DBL",
		]
		let turns = ["ULB", "DRB", "DLF", "DBL"].map { axis in
			let opposite = ShortSearch.rotate(axis, along: "UD", "LR", "FB")
			return { (piece: String) in
				let common = piece.filter { axis.contains($0) }.count
				return common * 2 > piece.count ? ShortSearch.rotate(piece, along: axis, opposite) : piece
			}
		}
		return ShortSearch(
			faces: ["U", "R", "L", "B"],
			first: .init(stickers: faces, turns: turns),
			second: .init(stickers: corners, turns: turns),
			minimum: 7
		)
	}()

	static func generate(using random: inout some RandomNumberGenerator) -> String {
		search.generate(using: &random)
	}
}
