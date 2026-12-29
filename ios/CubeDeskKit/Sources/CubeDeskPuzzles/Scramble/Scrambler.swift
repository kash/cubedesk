public enum Scrambler {
	public static func matchScramble(matchID: String, round: Int) async -> String {
		var random = SeededRandom("\(matchID):\(round)")
		return generate("333", using: &random)
	}

	public static func generate(_ typeID: String) -> String {
		var random = SystemRandomNumberGenerator()
		return generate(typeID, using: &random)
	}

	static func generate(_ typeID: String, using random: inout some RandomNumberGenerator) -> String {
		switch typeID {
		case "222": Cube222Scrambler.generate(using: &random)
		case "333": Cube333Scrambler.generate(using: &random)
		case "333bl": Cube333Scrambler.generateBlind(using: &random)
		case "444": Cube444Scrambler.generate(using: &random)
		case "555": BigCubeScrambler.generate(size: 5, using: &random)
		case "666": BigCubeScrambler.generate(size: 6, using: &random)
		case "777": BigCubeScrambler.generate(size: 7, using: &random)
		case "pyram": PyraminxScrambler.generate(using: &random)
		case "skewb": SkewbScrambler.generate(using: &random)
		case "sq1": Square1Scrambler.generate(using: &random)
		case "clock": ClockScrambler.generate(using: &random)
		case "minx": MegaminxScrambler.generate(using: &random)
		case "fto": FtoScrambler.generate(using: &random)
		default: ""
		}
	}
}
