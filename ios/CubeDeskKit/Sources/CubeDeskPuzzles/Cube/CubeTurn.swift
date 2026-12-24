public struct CubeTurn: Hashable, Sendable, CustomStringConvertible {
	public enum Amount: Int, CaseIterable, Hashable, Sendable {
		case clockwise = 1, half, counterclockwise
	}

	public let face: CubeFace
	public let amount: Amount

	public init(_ face: CubeFace, _ amount: Amount = .clockwise) {
		self.face = face
		self.amount = amount
	}

	public init?(_ notation: some StringProtocol) {
		guard let letter = notation.first, let face = CubeFace(letter: letter) else { return nil }
		switch notation.dropFirst() {
		case "": self.init(face)
		case "2": self.init(face, .half)
		case "'": self.init(face, .counterclockwise)
		default: return nil
		}
	}

	public var notation: String {
		switch amount {
		case .clockwise: "\(face.letter)"
		case .half: "\(face.letter)2"
		case .counterclockwise: "\(face.letter)'"
		}
	}

	public var description: String { notation }

	public var inverse: CubeTurn {
		switch amount {
		case .clockwise: CubeTurn(face, .counterclockwise)
		case .half: self
		case .counterclockwise: CubeTurn(face, .clockwise)
		}
	}

	public static func parse(_ algorithm: String) -> [CubeTurn]? {
		var turns: [CubeTurn] = []
		for token in algorithm.split(whereSeparator: \.isWhitespace) {
			guard let turn = CubeTurn(token) else { return nil }
			turns.append(turn)
		}
		return turns
	}
}
