import Foundation
import Testing
@testable import CubeDeskPuzzles

struct ScrambleTests {
	private struct Sample: Decodable {
		let scramble: String
		let colors: String?
	}

	private static let typeIDs = [
		"222", "333", "333bl", "444", "555", "666", "777", "pyram", "skewb", "sq1", "clock", "minx", "fto",
	]

	private static func samples(_ typeID: String) throws -> [Sample] {
		let url = try #require(Bundle.module.url(forResource: "scrambles", withExtension: "json"))
		let samples = try JSONDecoder().decode([String: [Sample]].self, from: Data(contentsOf: url))
		return try #require(samples[typeID])
	}

	@Test(arguments: typeIDs)
	func matchesTheWebForTheSameSeed(typeID: String) throws {
		for (index, sample) in try Self.samples(typeID).enumerated() {
			var random = SeededRandom("golden:\(index)")
			#expect(Scrambler.generate(typeID, using: &random) == sample.scramble)
		}
	}

	@Test(arguments: typeIDs)
	func drawsTheScrambledPuzzle(typeID: String) throws {
		for sample in try Self.samples(typeID) {
			let drawing = ScrambleDrawing.make(scrambleTypeID: typeID, scramble: sample.scramble)
			#expect(drawing?.polygons.map(\.color.rawValue).joined(separator: " ") == sample.colors)
		}
	}

	@Test func usesEachStoredScrambleOnce() async throws {
		let suiteName = "ScrambleTests.\(UUID().uuidString)"
		defer {
			UserDefaults().removePersistentDomain(forName: suiteName)
		}
		ScrambleStore(suiteName: suiteName).add("R U", for: "222")

		let provider = ScrambleProvider(store: ScrambleStore(suiteName: suiteName))
		#expect(await provider.next(for: "222") == "R U")
		#expect(await provider.next(for: "222") != "R U")
		#expect(await provider.next(for: "unknown").isEmpty)
		#expect(ScrambleStore(suiteName: suiteName).take("222") != "R U")
	}
}
