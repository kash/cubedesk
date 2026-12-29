import Foundation

public enum SmartTurnCoding {
	private struct LegacyTurn: Decodable {
		let turn: String
		let completedAt: Int

		enum CodingKeys: CodingKey {
			case turn, completedAt
		}

		init(from decoder: any Decoder) throws {
			let container = try decoder.container(keyedBy: CodingKeys.self)
			turn = try container.decode(String.self, forKey: .turn)
			if let milliseconds = try? container.decode(Double.self, forKey: .completedAt) {
				completedAt = Int(milliseconds)
				return
			}
			let text = try container.decode(String.self, forKey: .completedAt)
			let style = Date.ISO8601FormatStyle(includingFractionalSeconds: text.contains("."))
			completedAt = try style.parse(text).milliseconds
		}
	}

	public static func encode(_ turns: [SmartTurn]) -> String {
		var previous: Int?
		return turns
			.map { turn in
				let time = turn.completedAt.milliseconds
				let gap = max(0, time - (previous ?? time))
				previous = time
				return "\(gap)\(turn.turn.notation)"
			}
			.joined(separator: " ")
	}

	public static func decode(_ encoded: String) -> [RecordedSmartTurn]? {
		if encoded.hasPrefix("[") { return decodeLegacy(encoded) }

		var time = 0
		var turns: [RecordedSmartTurn] = []
		for token in encoded.split(separator: " ") {
			let digits = token.prefix { $0.isASCII && $0.isNumber }
			let turn = token.dropFirst(digits.count)
			guard let gap = Int(digits), !turn.isEmpty else { return nil }
			time += gap
			turns.append(RecordedSmartTurn(turn: String(turn), completedAtMilliseconds: time))
		}
		return turns
	}

	private static func decodeLegacy(_ json: String) -> [RecordedSmartTurn]? {
		try? JSONDecoder().decode([LegacyTurn].self, from: Data(json.utf8)).map {
			RecordedSmartTurn(turn: $0.turn, completedAtMilliseconds: $0.completedAt)
		}
	}
}

extension Date {
	var milliseconds: Int { Int((timeIntervalSince1970 * 1000).rounded()) }
}
