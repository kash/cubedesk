enum LastLayerCase {
	private static let permutations = [
		1: "U perm (a)", 2: "U perm (b)", 3: "H perm", 4: "Z perm", 5: "A perm (a)", 6: "A perm (b)", 7: "E perm",
		8: "F perm", 9: "G perm (a)", 10: "G perm (b)", 11: "G perm (c)", 12: "G perm (d)", 13: "R perm (a)",
		14: "R perm (b)", 15: "J perm (a)", 16: "J perm (b)", 17: "N perm (a)", 18: "N perm (b)", 19: "T perm",
		20: "V perm", 21: "Y perm",
	]

	static func orientation(_ key: String) -> String? {
		number(key).map { "Case \($0)" }
	}

	static func permutation(_ key: String) -> String? {
		number(key).flatMap { permutations[$0] }
	}

	private static func number(_ key: String) -> Int? {
		key.split(separator: "_").last.flatMap { Int($0) }
	}
}
