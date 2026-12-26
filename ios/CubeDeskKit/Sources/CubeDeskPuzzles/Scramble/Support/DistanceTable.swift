enum DistanceTable {
	static func build(
		stateCount: Int,
		moveCount: Int,
		next: (_ state: Int, _ move: Int) -> Int
	) -> LookupTable<Int8> {
		build(stateCount: stateCount, sources: [0]) { state, visit in
			for move in 0..<moveCount {
				visit(next(state, move))
			}
		}
	}

	static func build(
		stateCount: Int,
		sources: [Int],
		visitNeighbors: (_ state: Int, _ visit: (Int) -> Void) -> Void
	) -> LookupTable<Int8> {
		let distances = LookupTable<Int8>(repeating: -1, count: stateCount)
		for source in sources {
			distances[source] = 0
		}
		var frontier = sources
		var distance = 0
		while !frontier.isEmpty {
			distance += 1
			var reached: [Int] = []
			for state in frontier {
				visitNeighbors(state) { neighbor in
					if distances[neighbor] == -1 {
						distances[neighbor] = distance
						reached.append(neighbor)
					}
				}
			}
			frontier = reached
		}
		return distances
	}
}
