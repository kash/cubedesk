import CubeDeskCore
import CubeDeskPuzzles
import Observation

@MainActor
@Observable
final class ScrambleModel {
	private(set) var text = ""
	private(set) var typeID = ""
	private(set) var isGenerating = false

	@ObservationIgnored private let provider: ScrambleProvider
	private var earlier: [String] = []
	@ObservationIgnored private var later: [String] = []
	@ObservationIgnored private var request = 0

	private static let rememberedCount = 20

	init(provider: ScrambleProvider) {
		self.provider = provider
	}

	var hasPrevious: Bool { !earlier.isEmpty }
	var generatesScrambles: Bool { typeID != "none" }

	func load(typeID: String) {
		self.typeID = typeID
		earlier = []
		later = []
		generate()
	}

	func advance() {
		if !text.isEmpty {
			earlier.append(text)
			if earlier.count > Self.rememberedCount { earlier.removeFirst() }
		}
		if let next = later.popLast() { replace(with: next) } else { generate() }
	}

	func goBack() {
		guard let previous = earlier.popLast() else { return }
		if !text.isEmpty { later.append(text) }
		replace(with: previous)
	}

	private func replace(with newText: String) {
		request += 1
		isGenerating = false
		text = newText
	}

	private func generate() {
		if let ready = provider.takeReady(for: typeID) { return replace(with: ready) }
		replace(with: "")
		guard generatesScrambles else { return }
		isGenerating = true
		let current = request
		let typeID = typeID
		Task {
			let scramble = await provider.next(for: typeID)
			if current == request { replace(with: scramble) }
		}
	}
}
