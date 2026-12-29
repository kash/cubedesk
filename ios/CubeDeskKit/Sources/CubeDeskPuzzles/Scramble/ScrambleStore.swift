import Foundation
import Synchronization

final class ScrambleStore: Sendable {
	private static let key = "cubedesk.nextScrambles.v3"

	private let suiteName: String?
	private let scrambles: Mutex<[String: [String]]>
	private let saving = Mutex(())

	init(suiteName: String? = nil) {
		self.suiteName = suiteName
		let stored = Self.defaults(suiteName).dictionary(forKey: Self.key) as? [String: [String]]
		scrambles = Mutex(stored ?? [:])
	}

	func count(for typeID: String) -> Int {
		scrambles.withLock { $0[typeID]?.count ?? 0 }
	}

	func take(_ typeID: String, saves: Bool = true) -> String? {
		let scramble: String? = scrambles.withLock { scrambles in
			guard var stored = scrambles[typeID], !stored.isEmpty else {
				return nil
			}
			let scramble = stored.removeFirst()
			scrambles[typeID] = stored.isEmpty ? nil : stored
			return scramble
		}
		if saves, scramble != nil {
			save()
		}
		return scramble
	}

	func add(_ scramble: String, for typeID: String) {
		scrambles.withLock { $0[typeID, default: []].append(scramble) }
		save()
	}

	func putBack(_ returned: [String], for typeID: String) {
		scrambles.withLock { $0[typeID, default: []].insert(contentsOf: returned, at: 0) }
	}

	func save() {
		saving.withLock { _ in
			Self.defaults(suiteName).set(scrambles.withLock { $0 }, forKey: Self.key)
		}
	}

	private static func defaults(_ suiteName: String?) -> UserDefaults {
		suiteName.flatMap(UserDefaults.init(suiteName:)) ?? .standard
	}
}
