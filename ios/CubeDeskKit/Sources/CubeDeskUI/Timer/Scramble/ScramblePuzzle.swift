import CubeDeskPuzzles
import SwiftUI

struct ScramblePuzzle: View {
	static let cubeSizes = ["222": 2, "333": 3, "333bl": 3, "444": 4, "555": 5, "666": 6, "777": 7]

	let scramble: String
	let typeID: String
	var stage: CubeStage?
	@AppStorage("timerShowsFlatScramble") private var showsFlat = false
	@State private var previewOrbit = CubeOrbit()
	@State private var shownScramble: String?

	static func supports(_ typeID: String) -> Bool {
		cubeSizes[typeID] != nil || ["pyram", "skewb", "sq1", "minx", "fto"].contains(typeID)
	}

	var body: some View {
		ZStack {
			if let size, !showsFlat {
				if let stage {
					cube(stage: stage, size: size)
				} else {
					ScrambleCube(scramble: scramble, size: size, orbit: previewOrbit)
				}
			} else {
				ScrambleDrawingView(scramble: scramble, scrambleTypeID: typeID)
					.transition(.opacity)
			}
		}
		.frame(maxWidth: .infinity, maxHeight: .infinity)
		.contentShape(.rect)
		.onTapGesture {
			guard size != nil else { return }
			Haptics.shared.select()
			withAnimation(Motion.snappy) { showsFlat.toggle() }
		}
		.accessibilityAddTraits(size == nil ? [] : .isButton)
		.overlay(alignment: .bottomTrailing) {
			if !showsFlat, size != nil { CubeResetButton(orbit: stage?.orbitState ?? previewOrbit) }
		}
		.accessibilityHint(size == nil ? "" : showsFlat ? "Shows the cube" : "Shows all sides")
	}

	private var size: Int? { Self.cubeSizes[typeID] }

	private func cube(stage: CubeStage, size: Int) -> some View {
		CubeView(stage: stage, grip: Circle().scale(0.9))
			.aspectRatio(1, contentMode: .fit)
			.onChange(of: size, initial: true) {
				stage.setSize(size, animated: false)
				shownScramble = nil
				show(scramble, on: stage, animated: false)
			}
			.onChange(of: scramble) { show(scramble, on: stage, animated: true) }
			.accessibilityLabel("Scrambled cube")
	}

	private func show(_ scramble: String, on stage: CubeStage, animated: Bool) {
		guard scramble != shownScramble else { return }
		shownScramble = scramble
		let turns = LayerTurn.sequence(scramble, size: stage.size)
		stage.resetToSolved()
		guard !turns.isEmpty else { return }
		let pace = max(0.032, min(0.075, 1.1 / Float(turns.count)))
		stage.perform(turns, durations: turns.map { _ in pace })
		if !animated || UIAccessibility.isReduceMotionEnabled { stage.finishTurns() }
	}
}
