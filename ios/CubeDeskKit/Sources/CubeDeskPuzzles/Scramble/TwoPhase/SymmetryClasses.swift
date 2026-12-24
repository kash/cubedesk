struct SymmetryClasses: Sendable {
	let representatives: LookupTable<UInt16>
	let classes: LookupTable<UInt16>
	let selfSymmetries: LookupTable<UInt16>
	let members: LookupTable<UInt16>
	let count: Int

	init(rawCount: Int, classCount: Int, symmetryCount: Int, conjugate: (_ raw: Int, _ visit: (Int, Int) -> Void) -> Void) {
		representatives = LookupTable(count: classCount)
		classes = LookupTable(repeating: .max, count: rawCount)
		selfSymmetries = LookupTable(count: classCount)
		members = LookupTable(count: classCount * symmetryCount)
		count = classCount

		var next = 0
		for raw in 0..<rawCount where classes[raw] == Int(UInt16.max) {
			conjugate(raw) { [classes, selfSymmetries, members] symmetry, image in
				members[next * symmetryCount + symmetry] = image
				if image == raw {
					selfSymmetries[next] |= 1 << symmetry
				}
				classes[image] = next * symmetryCount + symmetry
			}
			representatives[next] = raw
			next += 1
		}
	}
}
