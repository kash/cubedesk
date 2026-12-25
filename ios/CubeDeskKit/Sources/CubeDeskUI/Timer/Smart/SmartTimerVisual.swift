import CubeDeskSmartCube
import SwiftUI

struct SmartTimerVisual: View {
	let activity: SmartTimerManager.Activity
	@Environment(\.accessibilityReduceMotion) private var reduceMotion

	var body: some View {
		ZStack {
			Capsule().stroke(Palette.pressed, lineWidth: 2)
			HStack {
				pad
				Spacer()
				RoundedRectangle(cornerRadius: 5, style: .continuous)
					.stroke(Palette.pressed, lineWidth: 2)
					.frame(width: 46, height: 18)
					.overlay { if activity == .running { dots } }
				Spacer()
				pad
			}
			.padding(8)
		}
		.aspectRatio(200 / 44, contentMode: .fit)
		.animation(.easeOut(duration: 0.12), value: activity)
		.accessibilityElement()
		.accessibilityLabel("Smart timer")
		.accessibilityValue(description)
	}

	private var pad: some View {
		Circle()
			.fill(padColor.opacity(isTouched ? 0.22 : 0))
			.stroke(padColor, lineWidth: 2.5)
			.aspectRatio(1, contentMode: .fit)
	}

	private var dots: some View {
		HStack(spacing: 5) {
			ForEach(0..<3, id: \.self) { index in
				Circle()
					.fill(Palette.white)
					.frame(width: 4, height: 4)
					.phaseAnimator([1, 0.3]) { dot, opacity in
						dot.opacity(reduceMotion ? 1 : opacity)
					} animation: { _ in
						.easeInOut(duration: 0.5).delay(Double(index) * 0.12)
					}
			}
		}
	}

	private var isTouched: Bool { activity == .handsOn || activity == .ready }

	private var padColor: Color {
		switch activity {
		case .handsOn: Palette.waiting
		case .ready: Palette.ready
		default: Palette.pressed
		}
	}

	private var description: String {
		switch activity {
		case .idle: "Idle"
		case .handsOn: "Hands on"
		case .ready: "Ready"
		case .running: "Running"
		case .stopped: "Stopped"
		}
	}
}
