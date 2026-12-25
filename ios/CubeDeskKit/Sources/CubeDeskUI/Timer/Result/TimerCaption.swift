import CubeDeskCore
import CubeDeskSmartCube
import SwiftUI

struct TimerCaption: View {
	let model: TimerModel

	var body: some View {
		caption
			.font(.system(.subheadline, weight: .semibold))
			.monospacedDigit()
			.lineLimit(1)
			.minimumScaleFactor(0.7)
			.padding(.horizontal, Spacing.margin)
			.dynamicTypeSize(...DynamicTypeSize.accessibility1)
	}

	@ViewBuilder
	private var caption: some View {
		if let record = model.latest.record {
			line(record.title, Palette.best)
		} else if model.latest.deleted != nil {
			line("Solve deleted")
		} else if model.usesKeypad {
			if let solve = model.latest.solve {
				Button { model.sheet = .solve(solve.id) } label: {
					line("Saved \(TimeFormat.string(solve.time, decimals: model.decimals))", Palette.text)
						.contentShape(.rect.inset(by: -10))
				}
				.buttonStyle(PressFadeStyle())
				.accessibilityHint("Opens the solve")
			}
		} else if let delta = model.latest.delta {
			change(delta)
		} else if model.latest.solve == nil, let hint {
			line(hint)
		}
	}

	private func line(_ text: String, _ color: Color = Palette.secondaryText) -> some View {
		Text(text)
			.foregroundStyle(color)
			.contentTransition(.opacity)
			.allowsHitTesting(model.usesKeypad)
	}

	private func change(_ delta: Double) -> some View {
		let amount = TimeFormat.string(abs(delta), decimals: model.decimals)
		return line(
			delta < 0 ? "\(amount) faster than your average of 5" : "\(amount) slower than your average of 5",
			delta < 0 ? Palette.green : Palette.secondaryText
		)
	}

	private var hint: String? {
		switch model.input {
		case .touch:
			model.settings.inspection ? "Tap to start inspection" : "Hold, then let go to start"
		case .smartTimer:
			model.smartTimer.manager.phase == .connected ? "Place your hands on the timer" : nil
		case .smartCube:
			smartCubeHint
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

struct TimingNotice: View {
	let model: TimerModel

	var body: some View {
		if model.engine.isSolving, model.engine.stopsOnTouch, model.input != .touch {
			Text("Lost your \(model.input == .smartCube ? "cube" : "timer"). Tap anywhere to stop")
				.font(.system(.subheadline, weight: .semibold))
				.foregroundStyle(Palette.secondaryText)
				.padding(.bottom, Spacing.xxl)
				.frame(maxHeight: .infinity, alignment: .bottom)
				.allowsHitTesting(false)
				.transition(.opacity)
		} else if model.latest.celebration != nil, let record = model.latest.celebration {
			Text(record.title)
				.font(.system(.title2, weight: .bold))
				.foregroundStyle(Palette.onAccent)
				.allowsHitTesting(false)
				.transition(.opacity)
		}
	}
}
