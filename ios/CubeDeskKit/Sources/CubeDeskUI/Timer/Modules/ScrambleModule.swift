import CubeDeskCore
import CubeDeskPuzzles
import SwiftUI

struct ScrambleModule: View {
	let model: TimerModel
	@AppStorage("timerShowsFlatScramble") private var showsFlat = false
	@Environment(\.isCubeArriving) private var isCubeArriving
	@State private var stage: CubeStage?
	@State private var isVisible = false
	@State private var cubeFrame: CGRect?
	@State private var shownScramble: String?

	var body: some View {
		ZStack(alignment: .topTrailing) {
			drawing
				.frame(maxWidth: .infinity, maxHeight: .infinity)
			if cubeSize != nil, model.input != .smartCube {
				ModuleButton(
					title: showsFlat ? "Show the cube" : "Show all sides", systemImage: showsFlat ? "cube" : "square.grid.3x3"
				) {
					withAnimation(Motion.fade) { showsFlat.toggle() }
				}
			}
		}
		.dynamicTypeSize(...DynamicTypeSize.xxLarge)
		.preference(key: CubeDestinationKey.self, value: isVisible && showsCube ? cubeFrame : nil)
		.onScrollVisibilityChange(threshold: 0.02) { isVisible = $0 }
	}

	private var cubeSize: Int? { Self.cubeSizes[model.scramble.typeID] }

	private var showsCube: Bool { cubeSize != nil && !showsFlat && model.input != .smartCube }

	private static let cubeSizes = ["222": 2, "333": 3, "333bl": 3, "444": 4, "555": 5, "666": 6, "777": 7]

	@ViewBuilder
	private var drawing: some View {
		if let cubeSize, showsCube {
			cube(size: cubeSize)
		} else if ScrambleDrawing.supports(model.scramble.typeID) {
			ScrambleDrawingView(scramble: model.scramble.text, scrambleTypeID: model.scramble.typeID)
				.padding(.vertical, Spacing.s)
				.transition(.opacity)
		} else {
			ModulePlaceholder(model: model, text: "No drawing for this scramble")
		}
	}

	private func cube(size: Int) -> some View {
		ZStack {
			if isVisible, let stage {
				CubeView(stage: stage, grip: Circle().scale(0.84))
					.opacity(isCubeArriving ? 0 : 1)
			}
		}
		.aspectRatio(1, contentMode: .fit)
		.frame(maxWidth: 250, maxHeight: .infinity)
		.onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { cubeFrame = $0 }
		.onChange(of: isVisible, initial: true) { prepare(size: size) }
		.onChange(of: size) { prepare(size: size) }
		.onChange(of: model.scramble.text) { show(model.scramble.text, animated: true) }
		.onChange(of: isCubeArriving) { show(model.scramble.text, animated: true) }
		.accessibilityLabel("Scrambled cube")
	}

	private func prepare(size: Int) {
		guard isVisible else { return }
		if let stage { stage.setSize(size, animated: false) } else { stage = CubeStage(size: size) }
		shownScramble = nil
		show(model.scramble.text, animated: false)
	}

	private func show(_ scramble: String, animated: Bool) {
		guard let stage, isVisible, scramble != shownScramble, !isCubeArriving else { return }
		shownScramble = scramble
		let turns = LayerTurn.sequence(scramble, size: stage.size)
		stage.resetToSolved()
		guard !turns.isEmpty else { return }
		let pace = max(0.032, min(0.075, 1.1 / Float(turns.count)))
		stage.perform(turns, durations: turns.map { _ in pace })
		if !animated || UIAccessibility.isReduceMotionEnabled { stage.finishTurns() }
	}
}

private extension ScrambleDrawing {
	static func supports(_ typeID: String) -> Bool {
		typeID != "clock" && typeID != "none"
	}
}
