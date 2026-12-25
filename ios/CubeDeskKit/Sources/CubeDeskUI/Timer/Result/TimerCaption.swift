import CubeDeskCore
import CubeDeskSmartCube
import SwiftUI

struct TimerCaption: View {
	let model: TimerModel

	var body: some View {
		ZStack {
			if model.engine.isInspecting {
				line("Hold to start")
			} else if hasLostDevice {
				line("Lost your \(model.input == .smartCube ? "cube" : "timer"). Tap anywhere to stop")
			} else if model.showsChrome {
				idle
			}
		}
		.font(.system(.subheadline))
		.foregroundStyle(Palette.secondaryText)
		.monospacedDigit()
		.lineLimit(1)
		.minimumScaleFactor(0.7)
		.padding(.horizontal, Spacing.margin)
		.dynamicTypeSize(...DynamicTypeSize.accessibility1)
		.allowsHitTesting(model.usesKeypad)
	}

	@ViewBuilder
	private var idle: some View {
		if model.usesKeypad, model.keypad.isInvalid {
			line("Seconds only go up to 59")
		} else if model.usesKeypad, let solve = model.latest.solve {
			Button { model.sheet = .solve(solve.id) } label: {
				line("Saved \(TimeFormat.string(solve.time, decimals: model.decimals))").contentShape(.rect.inset(by: -10))
			}
			.buttonStyle(PressFadeStyle())
			.accessibilityHint("Opens the solve")
		} else if let deviceHint, model.latest.solve == nil {
			line(deviceHint)
		} else if isNew {
			line(model.settings.inspection ? "Tap to start inspection" : "Touch and hold to start")
		}
	}

	private var isNew: Bool {
		model.input == .touch && !model.usesKeypad && model.library.isLoaded
			&& model.library.count(SolveFilter(fromTimerOnly: false)) == 0
	}

	private func line(_ text: String) -> some View {
		Text(text).transition(.opacity)
	}

	private var hasLostDevice: Bool {
		model.engine.isSolving && model.engine.stopsOnTouch && model.input != .touch
	}

	private var deviceHint: String? {
		switch model.input {
		case .touch: nil
		case .smartTimer: model.smartTimer.manager.phase == .connected ? "Place your hands on the timer" : nil
		case .smartCube: smartCubeHint
		}
	}

	private var smartCubeHint: String? {
		let cube = model.cube
		guard cube.isConnected, !cube.tracker.isPuzzleMismatched else { return nil }
		return switch cube.tracker.phase {
		case .needsSolve: "Solve your cube to start"
		case .ready: "Turn to start"
		case .scrambling: "Scramble your cube"
		case .solving: nil
		}
	}
}
