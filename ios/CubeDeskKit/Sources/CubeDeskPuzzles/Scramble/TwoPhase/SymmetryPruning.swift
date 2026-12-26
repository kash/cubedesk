struct SymmetryPruning {
	let rawCount: Int
	let moveCount: Int
	let symmetryShift: Int
	let maximumDepth: Int
	let backwardDepth: Int
	let symmetricMoves: LookupTable<UInt16>
	let selfSymmetries: LookupTable<UInt16>

	func build(
		nextRaw: (_ raw: Int, _ move: Int, _ symmetry: Int) -> Int,
		conjugateRaw: (_ raw: Int, _ symmetry: Int) -> Int
	) -> LookupTable<UInt8> {
		let symmetryMask = 1 << symmetryShift - 1
		let stateCount = rawCount * (symmetricMoves.count / moveCount)
		let unset = maximumDepth + 1
		let table = LookupTable<UInt8>(repeating: UInt8(unset), count: stateCount)
		table[0] = 0

		for depth in 1...maximumDepth {
			let isBackward = depth - 1 > backwardDepth
			let source = isBackward ? unset : depth - 1
			let target = isBackward ? depth - 1 : unset

			for state in 0..<stateCount where table[state] == source {
				let raw = state % rawCount
				let symmetric = state / rawCount
				for move in 0..<moveCount {
					let next = symmetricMoves[symmetric * moveCount + move]
					let nextSymmetric = next >> symmetryShift
					let neighborRaw = nextRaw(raw, move, next & symmetryMask)
					let neighbor = nextSymmetric * rawCount + neighborRaw
					if table[neighbor] != target {
						continue
					}
					if isBackward {
						table[state] = depth
						break
					}
					table[neighbor] = depth

					var remaining = selfSymmetries[nextSymmetric] >> 1
					var symmetry = 1
					while remaining != 0 {
						if remaining & 1 == 1 {
							let twin = nextSymmetric * rawCount + conjugateRaw(neighborRaw, symmetry)
							if table[twin] == target {
								table[twin] = depth
							}
						}
						remaining >>= 1
						symmetry += 1
					}
				}
			}
		}
		return table
	}
}
