struct LookupTable<Element: FixedWidthInteger & BitwiseCopyable & Sendable>: @unchecked Sendable {
	let base: UnsafeMutablePointer<Element>
	let count: Int

	init(repeating value: Element = 0, count: Int) {
		base = .allocate(capacity: count)
		base.initialize(repeating: value, count: count)
		self.count = count
	}

	init(_ values: [Int]) {
		self.init(count: values.count)
		for (index, value) in values.enumerated() {
			self[index] = value
		}
	}

	@inline(__always)
	subscript(index: Int) -> Int {
		get {
			assert(index >= 0 && index < count)
			return Int(truncatingIfNeeded: base[index])
		}
		nonmutating set {
			assert(index >= 0 && index < count)
			base[index] = Element(truncatingIfNeeded: newValue)
		}
	}
}
