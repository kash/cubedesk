enum Cube222Ergonomics {
	private static let regrip = 20

	static func cost(ofReversed moves: ArraySlice<Int>, grip: Int) -> Int {
		guard let move = moves.last else {
			return 0
		}
		let rest = moves.dropLast()

		switch move {
		case 0:
			return 7 + cost(ofReversed: rest, grip: grip)
		case 1:
			return 10 + cost(ofReversed: rest, grip: grip)
		case 2:
			if grip == 0 {
				return 8 + cost(ofReversed: rest, grip: 0)
			}
			let regripped = regrip + 8 + cost(ofReversed: rest, grip: 0)
			return grip == 1 ? regripped : min(regripped, 20 + cost(ofReversed: rest, grip: grip))
		case 3:
			return grip > -1
				? 6 + cost(ofReversed: rest, grip: grip - 1)
				: regrip + 6 + cost(ofReversed: rest, grip: -1)
		case 4:
			return grip == 0
				? regrip + 10 + min(cost(ofReversed: rest, grip: -1), cost(ofReversed: rest, grip: 1))
				: 10 + cost(ofReversed: rest, grip: -grip)
		case 5:
			return grip < 1
				? 6 + cost(ofReversed: rest, grip: grip + 1)
				: regrip + 6 + cost(ofReversed: rest, grip: 1)
		case 6:
			return grip == 0
				? regrip + 19 + min(cost(ofReversed: rest, grip: -1), cost(ofReversed: rest, grip: 1))
				: 19 + cost(ofReversed: rest, grip: grip)
		case 7:
			return (grip == -1 ? 0 : regrip) + 30 + cost(ofReversed: rest, grip: -1)
		default:
			return (grip == -1 ? 0 : regrip) + 10 + cost(ofReversed: rest, grip: -1)
		}
	}
}
