import Dispatch

enum Parallel {
	static func map<Value: Sendable>(
		_ count: Int, when isWorthwhile: Bool, _ make: @Sendable (Int) -> Value
	) -> [Value] {
		guard isWorthwhile, count > 1 else { return (0..<count).map(make) }
		return [Value](unsafeUninitializedCapacity: count) { buffer, initialized in
			nonisolated(unsafe) let slots = buffer
			DispatchQueue.concurrentPerform(iterations: count) { index in
				slots.initializeElement(at: index, to: make(index))
			}
			initialized = count
		}
	}
}
