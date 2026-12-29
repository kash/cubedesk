import CubeDeskCore
import CubeDeskPuzzles
import Observation

@MainActor
@Observable
final class ScrambleModel {
	private(set) var text = ""
	private(set) var typeID = ""
	private(set) var isGenerating = false
	private(set) var hasPrevious = false

	@ObservationIgnored private(set) var tokens: [ScrambleToken] = []
	@ObservationIgnored private(set) var speech = ""
	@ObservationIgnored private(set) lazy var stage = CubeStage()
	@ObservationIgnored private let provider: ScrambleProvider
	@ObservationIgnored private var later: [String] = []
	@ObservationIgnored private var earlier: [String] = [] {
		didSet { if hasPrevious == earlier.isEmpty { hasPrevious = !earlier.isEmpty } }
	}

	private static let rememberedCount = 20

	init(provider: ScrambleProvider) {
		self.provider = provider
	}

	var generatesScrambles: Bool { typeID != "none" }

	func load(typeID: String) {
		if typeID != self.typeID { provider.putBack([text] + later.reversed(), for: self.typeID) }
		self.typeID = typeID
		earlier = []
		later = []
		Task { await provider.prepare(typeID) }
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

	func setTimerRunning(_ isRunning: Bool) {
		Task { await provider.setPaused(isRunning) }
	}

	private func replace(with newText: String) {
		isGenerating = false
		tokens = ScrambleToken.tokens(newText)
		speech = ScrambleToken.speech(newText)
		text = newText
	}

	private func generate() {
		if let ready = provider.takeReady(for: typeID) { return replace(with: ready) }
		replace(with: "")
		isGenerating = true
		let typeID = typeID
		Task {
			let scramble = await provider.next(for: typeID)
			if isGenerating, typeID == self.typeID {
				replace(with: scramble)
			} else {
				provider.putBack([scramble], for: typeID)
			}
		}
	}
}
