import CubeDeskSmartCube
import SwiftUI

struct SmartTimerVisual: View {
	let activity: SmartTimerManager.Activity
	@Environment(\.accessibilityReduceMotion) private var reduceMotion

	var body: some View {
		HStack {
			pad
			Spacer()
			display
			Spacer()
			pad
		}
		.padding(9)
		.aspectRatio(200 / 50, contentMode: .fit)
		.panel()
		.animation(.easeOut(duration: 0.12), value: activity)
		.accessibilityElement()
		.accessibilityLabel("Smart timer")
		.accessibilityValue(description)
	}

	private var pad: some View {
		Circle()
			.fill(padColor.opacity(isTouched ? 0.18 : 0))
			.strokeBorder(isTouched ? padColor : Palette.border, lineWidth: isTouched ? 1.5 : 1)
			.aspectRatio(1, contentMode: .fit)
	}

	private var display: some View {
		RoundedRectangle(cornerRadius: 6, style: .continuous)
			.strokeBorder(Palette.border, lineWidth: 1)
			.frame(width: 54)
			.padding(.vertical, 5)
			.overlay { if activity == .running { dots } }
	}

	private var dots: some View {
		HStack(spacing: 5) {
			ForEach(0..<3, id: \.self) { index in
				Circle()
					.fill(Palette.text)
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

	private var padColor: Color { activity == .ready ? Palette.ready : Palette.waiting }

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
