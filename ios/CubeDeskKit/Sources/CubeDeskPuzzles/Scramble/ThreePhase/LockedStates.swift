import Synchronization

final class LockedStates: Sendable {
	private let storage = Mutex<[[UInt32]]>([])

	var chunks: [[UInt32]] {
		storage.withLock { $0 }
	}

	func append(_ states: [UInt32]) {
		storage.withLock { $0.append(states) }
	}
}
