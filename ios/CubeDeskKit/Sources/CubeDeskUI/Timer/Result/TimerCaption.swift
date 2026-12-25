import CubeDeskCore
import CubeDeskSmartCube
import SwiftUI

struct TimerCaption: View {
	let model: TimerModel

	var body: some View {
		ZStack {
			if model.engine.isInspecting {
				hint("Hold to start")
			} else if hasLostDevice {
				hint("Lost your \(model.input == .smartCube ? "cube" : "timer"). Tap anywhere to stop")
			} else if model.showsChrome {
				idle
			}
		}
		.lineLimit(1)
		.minimumScaleFactor(0.7)
		.dynamicTypeSize(...DynamicTypeSize.accessibility2)
		.allowsHitTesting(false)
	}

	@ViewBuilder
	private var idle: some View {
		if let record = model.latest.record {
			Text(record.message(eventName: model.event.name))
				.font(.subheadline.weight(.semibold))
				.foregroundStyle(Palette.green)
				.transition(.settle)
		} else if model.latest.deleted != nil {
			hint("Solve deleted")
		} else if let deviceHint, model.latest.solve == nil {
			hint(deviceHint)
		} else {
			CurrentAverages(model: model)
		}
	}

	private var hasLostDevice: Bool {
		model.engine.isSolving && model.engine.stopsOnTouch && model.input != .touch
	}

	private func hint(_ text: String) -> some View {
		Text(text)
			.font(.subheadline)
			.foregroundStyle(Palette.secondaryText)
			.transition(.opacity)
	}

	private var deviceHint: String? {
		switch model.input {
		case .touch: nil
		case .smartTimer: model.smartTimer.manager.phase == .connected && model.engine.grip == .released ? "Place your hands on the timer" : nil
		case .smartCube: smartCubeHint
		}
	}

	private var smartCubeHint: String? {
		let cube = model.cube
		guard cube.isConnected else { return nil }
		if cube.tracker.isPuzzleMismatched { return nil }
		return switch cube.tracker.phase {
		case .needsSolve: "Solve your cube to start"
		case .ready: "Turn to start"
		case .scrambling: "Scramble your cube"
		case .solving: nil
		}
	}
}
