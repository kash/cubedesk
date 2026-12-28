import CubeDeskPuzzles
import SwiftUI

@MainActor
@Observable
final class SolveReplay {
	private static let turnLead = 0.1
	private static let longestAnimatedSeek = 3

	let recording: RecordedSolve
	let orbit = CubeOrbit()
	let initialColors: [CubeFace]
	private(set) var stage: CubeStage?
	private(set) var position = 0.0
	private(set) var isPlaying = false

	private(set) var shownTurns = 0
	@ObservationIgnored private lazy var clock = FrameClock { [weak self] in self?.advance(by: $0) }

	init(_ recording: RecordedSolve) {
		self.recording = recording
		initialColors = recording.facelets(after: 0).compactMap(CubeFace.init(letter:))
	}

	private func prepareStage() -> CubeStage {
		if let stage { return stage }
		let stage = CubeStage(size: recording.size, orbit: orbit)
		stage.setState(facelets: recording.facelets(after: shownTurns))
		self.stage = stage
		return stage
	}

	func toggle() {
		isPlaying ? pause() : play()
	}

	func play() {
		if position >= recording.duration { seek(to: 0) }
		_ = prepareStage()
		isPlaying = true
		clock.start()
	}

	func pause() {
		isPlaying = false
		clock.stop()
	}

	func seek(to time: Double) {
		position = min(max(time, 0), recording.duration)
		let count = position > 0 ? recording.turnCount(at: position) : 0
		if count == shownTurns { return }
		let stage = prepareStage()
		if abs(count - shownTurns) <= Self.longestAnimatedSeek {
			for index in shownTurns..<max(count, shownTurns) { stage.enqueue(recording.turns[index]) }
			for index in (count..<max(count, shownTurns)).reversed() { stage.enqueue(recording.turns[index].inverse) }
		} else {
			stage.setState(facelets: recording.facelets(after: count))
		}
		shownTurns = count
	}

	private func advance(by time: Double) {
		guard let stage else { return }
		position = min(position + time, recording.duration)
		while shownTurns < recording.turns.count, recording.times[shownTurns] - Self.turnLead <= position {
			stage.enqueue(recording.turns[shownTurns])
			shownTurns += 1
		}
		if position >= recording.duration { pause() }
	}
}
