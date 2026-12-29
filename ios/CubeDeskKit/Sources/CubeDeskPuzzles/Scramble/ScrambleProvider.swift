public actor ScrambleProvider {
	public static let shared = ScrambleProvider()
	private static let readyCount = 10
	private static let queuedTypeIDs: Set<String> = ["222", "333", "333bl", "444", "pyram", "skewb", "sq1"]

	private let store: ScrambleStore
	private var generations: [String: Task<String, Never>] = [:]
	private var refills: Set<String> = []
	private var current: String?
	private var isPaused = false

	public init() {
		self.init(store: ScrambleStore())
	}

	init(store: ScrambleStore) {
		self.store = store
	}

	public func next(for scrambleTypeID: String) async -> String {
		while true {
			if let stored = store.take(scrambleTypeID) {
				refill(scrambleTypeID)
				return stored
			}
			guard Self.queuedTypeIDs.contains(scrambleTypeID) else {
				return Scrambler.generate(scrambleTypeID)
			}
			await generate(scrambleTypeID, priority: .userInitiated)
		}
	}

	public func prepare(_ scrambleTypeID: String) {
		current = scrambleTypeID
		refill(scrambleTypeID)
	}

	public func setPaused(_ isPaused: Bool) {
		self.isPaused = isPaused
		if let current {
			refill(current)
		}
	}

	public nonisolated func takeReady(for scrambleTypeID: String) -> String? {
		if let stored = store.take(scrambleTypeID, saves: false) {
			Task(priority: .utility) {
				await settle(scrambleTypeID)
			}
			return stored
		}
		return Self.queuedTypeIDs.contains(scrambleTypeID) ? nil : Scrambler.generate(scrambleTypeID)
	}

	public nonisolated func putBack(_ scrambles: [String], for scrambleTypeID: String) {
		let scrambles = scrambles.filter { !$0.isEmpty }
		guard !scrambles.isEmpty else {
			return
		}
		store.putBack(scrambles, for: scrambleTypeID)
		Task.detached(priority: .utility) { [store] in
			store.save()
		}
	}

	private func settle(_ scrambleTypeID: String) {
		store.save()
		refill(scrambleTypeID)
	}

	private func refill(_ scrambleTypeID: String) {
		guard needsMore(scrambleTypeID), refills.insert(scrambleTypeID).inserted else {
			return
		}
		Task(priority: .utility) {
			while needsMore(scrambleTypeID) {
				await generate(scrambleTypeID, priority: .utility)
			}
			refills.remove(scrambleTypeID)
		}
	}

	private func needsMore(_ scrambleTypeID: String) -> Bool {
		!isPaused && scrambleTypeID == current && Self.queuedTypeIDs.contains(scrambleTypeID)
			&& store.count(for: scrambleTypeID) < Self.readyCount
	}

	private func generate(_ scrambleTypeID: String, priority: TaskPriority) async {
		let task = generations[scrambleTypeID] ?? Task.detached(priority: priority) {
			Scrambler.generate(scrambleTypeID)
		}
		generations[scrambleTypeID] = task
		let scramble = await task.value
		guard generations[scrambleTypeID] == task else {
			return
		}
		generations[scrambleTypeID] = nil
		store.add(scramble, for: scrambleTypeID)
	}
}
