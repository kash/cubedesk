import CubeDeskCore
import CubeDeskData
import CubeDeskPuzzles
import Observation

@MainActor
@Observable
final class ScrambleModel {
	private(set) var text = ""
	private(set) var typeID = ""
	private(set) var isGenerating = false

	private let settings: SettingsStore
	@ObservationIgnored private let provider: ScrambleProvider
	private var earlier: [String] = []
	@ObservationIgnored private var later: [String] = []
	@ObservationIgnored private var request = 0

	private static let rememberedCount = 20

	init(settings: SettingsStore, provider: ScrambleProvider) {
		self.settings = settings
		self.provider = provider
	}

	var isLocked: Bool { settings.device.lockedScramble != nil }
	var hasPrevious: Bool { !earlier.isEmpty && !isLocked }
	var generatesScrambles: Bool { typeID != "none" }

	func load(typeID: String) {
		self.typeID = typeID
		earlier = []
		later = []
		if let locked = settings.device.lockedScramble {
			replace(with: locked)
		} else {
			generate()
		}
	}

	func advance() {
		guard !isLocked else { return }
		if !text.isEmpty {
			earlier.append(text)
			if earlier.count > Self.rememberedCount { earlier.removeFirst() }
		}
		if let next = later.popLast() { replace(with: next) } else { generate() }
	}

	func goBack() {
		guard !isLocked, let previous = earlier.popLast() else { return }
		if !text.isEmpty { later.append(text) }
		replace(with: previous)
	}

	func toggleLock() {
		if !isLocked, text.isEmpty { return }
		let locked = isLocked ? nil : text
		settings.update { $0.device.lockedScramble = locked }
	}

	func edit(_ newText: String) {
		guard !isLocked else { return }
		let words = newText.split(whereSeparator: \.isWhitespace)
		replace(with: words.joined(separator: " ").replacing("’", with: "'"))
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
