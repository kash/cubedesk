public actor ScrambleProvider {
	public static let shared = ScrambleProvider()
	private static let readyCount = 3

	private let store: ScrambleStore
	private var activeTypeIDs: Set<String> = []

	public init() {
		self.init(store: ScrambleStore())
	}

	init(store: ScrambleStore) {
		self.store = store
	}

	public func next(for scrambleTypeID: String) async -> String {
		let scramble = if let stored = store.take(scrambleTypeID) {
			stored
		} else {
			await Self.generate(scrambleTypeID, priority: .userInitiated)
		}
		prepare(scrambleTypeID)
		return scramble
	}

	public func prepare(_ scrambleTypeID: String) {
		guard
			store.count(for: scrambleTypeID) < Self.readyCount,
			activeTypeIDs.insert(scrambleTypeID).inserted
		else {
			return
		}
		Task(priority: .utility) {
			await refill(scrambleTypeID)
		}
	}

	public nonisolated func takeReady(for scrambleTypeID: String) -> String? {
		guard let scramble = store.take(scrambleTypeID) else {
			return nil
		}
		Task(priority: .utility) {
			await prepare(scrambleTypeID)
		}
		return scramble
	}

	private func refill(_ scrambleTypeID: String) async {
		while store.count(for: scrambleTypeID) < Self.readyCount {
			let scramble = await Self.generate(scrambleTypeID, priority: .utility)
			if scramble.isEmpty {
				break
			}
			store.add(scramble, for: scrambleTypeID)
		}
		activeTypeIDs.remove(scrambleTypeID)
	}

	private static func generate(_ scrambleTypeID: String, priority: TaskPriority) async -> String {
		await Task.detached(priority: priority) {
			Scrambler.generate(scrambleTypeID)
		}.value
	}
}
