import Foundation
import Synchronization

final class ScrambleStore: Sendable {
	private static let key = "cubedesk.nextScrambles"

	private let suiteName: String?
	private let scrambles: Mutex<[String: [String]]>

	init(suiteName: String? = nil) {
		self.suiteName = suiteName
		let stored = Self.defaults(suiteName).dictionary(forKey: Self.key) as? [String: [String]]
		scrambles = Mutex(stored ?? [:])
	}

	func count(for typeID: String) -> Int {
		scrambles.withLock { $0[typeID]?.count ?? 0 }
	}

	func take(_ typeID: String) -> String? {
		scrambles.withLock { scrambles in
			guard var stored = scrambles[typeID], !stored.isEmpty else {
				return nil
			}
			let scramble = stored.removeFirst()
			scrambles[typeID] = stored.isEmpty ? nil : stored
			save(scrambles)
			return scramble
		}
	}

	func add(_ scramble: String, for typeID: String) {
		scrambles.withLock { scrambles in
			scrambles[typeID, default: []].append(scramble)
			save(scrambles)
		}
	}

	private func save(_ scrambles: [String: [String]]) {
		Self.defaults(suiteName).set(scrambles, forKey: Self.key)
	}

	private static func defaults(_ suiteName: String?) -> UserDefaults {
		suiteName.flatMap(UserDefaults.init(suiteName:)) ?? .standard
	}
}
