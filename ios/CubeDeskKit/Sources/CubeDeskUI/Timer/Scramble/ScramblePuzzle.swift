import CubeDeskPuzzles
import SwiftUI

struct ScramblePuzzle: View {
	static let cubeSizes = ["222": 2, "333": 3, "333bl": 3, "444": 4, "555": 5, "666": 6, "777": 7]

	let scramble: String
	let typeID: String
	@AppStorage("timerShowsFlatScramble") private var showsFlat = false
	@Environment(\.isCubeArriving) private var isCubeArriving
	@State private var stage: CubeStage?
	@State private var frame: CGRect?
	@State private var shownScramble: String?

	static func supports(_ typeID: String) -> Bool {
		cubeSizes[typeID] != nil || ["pyram", "skewb", "sq1", "minx"].contains(typeID)
	}

	var body: some View {
		ZStack {
			if let size, !showsFlat {
				cube(size: size)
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
		.accessibilityHint(size == nil ? "" : showsFlat ? "Shows the cube" : "Shows all sides")
		.preference(key: CubeDestinationKey.self, value: size != nil && !showsFlat ? frame : nil)
	}

	private var size: Int? { Self.cubeSizes[typeID] }

	private func cube(size: Int) -> some View {
		ZStack {
			if let stage {
				CubeView(stage: stage, grip: Circle().scale(0.9))
					.opacity(isCubeArriving ? 0 : 1)
			}
		}
		.aspectRatio(1, contentMode: .fit)
		.onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { frame = $0 }
		.onChange(of: size, initial: true) { prepare(size: size) }
		.onChange(of: scramble) { show(scramble, animated: true) }
		.onChange(of: isCubeArriving) { show(scramble, animated: true) }
		.accessibilityLabel("Scrambled cube")
	}

	private func prepare(size: Int) {
		if let stage { stage.setSize(size, animated: false) } else { stage = CubeStage(size: size) }
		shownScramble = nil
		show(scramble, animated: false)
	}

	private func show(_ scramble: String, animated: Bool) {
		guard let stage, scramble != shownScramble, !isCubeArriving else { return }
		shownScramble = scramble
		let turns = LayerTurn.sequence(scramble, size: stage.size)
		stage.resetToSolved()
		guard !turns.isEmpty else { return }
		let pace = max(0.032, min(0.075, 1.1 / Float(turns.count)))
		stage.perform(turns, durations: turns.map { _ in pace })
		if !animated || UIAccessibility.isReduceMotionEnabled { stage.finishTurns() }
	}
}
