import SwiftUI

struct ScramblePuzzle: View {
	static let cubeSizes = ["222": 2, "333": 3, "333bl": 3, "444": 4, "555": 5, "666": 6, "777": 7]

	let scramble: String
	let typeID: String
	@AppStorage("timerShowsFlatScramble") private var showsFlat = false
	@State private var previewOrbit = CubeOrbit()

	static func supports(_ typeID: String) -> Bool {
		cubeSizes[typeID] != nil || ["pyram", "skewb", "sq1", "minx", "fto"].contains(typeID)
	}

	var body: some View {
		ZStack {
			if let size, !showsFlat {
				ScrambleCube(scramble: scramble, size: size, orbit: previewOrbit)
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
			if !showsFlat, size != nil { CubeResetButton(orbit: previewOrbit) }
		}
		.accessibilityHint(size == nil ? "" : showsFlat ? "Shows the cube" : "Shows all sides")
	}

	private var size: Int? { Self.cubeSizes[typeID] }
}
