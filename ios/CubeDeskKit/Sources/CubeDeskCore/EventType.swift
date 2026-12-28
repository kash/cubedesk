import Foundation

public struct EventType: Identifiable, Hashable, Sendable, Codable {
	public let id: String
	public let name: String
	public let scramble: String
	public let isDefault: Bool

	public init(id: String, name: String, scramble: String, isDefault: Bool = false) {
		self.id = id
		self.name = name
		self.scramble = scramble
		self.isDefault = isDefault
	}

	public static let cube3x3 = builtIn("333", "3x3")

	public static let defaults: [EventType] = [
		.cube3x3,
		builtIn("222", "2x2"),
		builtIn("444", "4x4"),
		builtIn("555", "5x5"),
		builtIn("666", "6x6"),
		builtIn("777", "7x7"),
		builtIn("333oh", "3x3 One-Handed", scramble: "333"),
		builtIn("333bl", "3x3 Blind"),
		builtIn("pyram", "Pyraminx"),
		builtIn("skewb", "Skewb"),
		builtIn("minx", "Megaminx"),
		builtIn("fto", "FTO"),
		builtIn("sq1", "Square-1"),
		builtIn("clock", "Clock"),
		builtIn("333mirror", "3x3 Mirror", scramble: "333"),
		builtIn("222oh", "2x2 One-Handed", scramble: "222"),
		builtIn("other", "Other", scramble: "none"),
	]

	private static func builtIn(_ id: String, _ name: String, scramble: String? = nil) -> EventType {
		EventType(id: id, name: name, scramble: scramble ?? id, isDefault: true)
	}

	private static let defaultsByID = Dictionary(uniqueKeysWithValues: defaults.map { ($0.id, $0) })

	public static func builtIn(id: String) -> EventType? {
		defaultsByID[id]
	}
}

public struct ScrambleType: Identifiable, Hashable, Sendable {
	public let id: String
	public let name: String

	public static let all: [ScrambleType] = [
		ScrambleType(id: "222", name: "2x2"),
		ScrambleType(id: "333", name: "3x3"),
		ScrambleType(id: "333bl", name: "3x3 Blind"),
		ScrambleType(id: "444", name: "4x4"),
		ScrambleType(id: "555", name: "5x5"),
		ScrambleType(id: "666", name: "6x6"),
		ScrambleType(id: "777", name: "7x7"),
		ScrambleType(id: "pyram", name: "Pyraminx"),
		ScrambleType(id: "skewb", name: "Skewb"),
		ScrambleType(id: "sq1", name: "Square-1"),
		ScrambleType(id: "clock", name: "Clock"),
		ScrambleType(id: "minx", name: "Megaminx"),
		ScrambleType(id: "fto", name: "FTO"),
		ScrambleType(id: "none", name: "None"),
	]
}
