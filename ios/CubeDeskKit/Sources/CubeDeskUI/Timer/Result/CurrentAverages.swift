import CubeDeskCore
import SwiftUI

struct CurrentAverages: View {
	let model: TimerModel

	var body: some View {
		let statistics = model.library.statistics(model.filter).value
		let five = statistics?.currentAverage(of: 5)?.time
		let twelve = statistics?.currentAverage(of: 12)?.time
		HStack(spacing: Spacing.l) {
			if let five {
				if let delta = model.latest.delta { change(delta) }
				average("ao5", five)
				if let twelve { average("ao12", twelve) }
			} else if statistics?.solveCount == 0, model.input == .touch, !model.usesKeypad {
				Text(model.settings.inspection ? "Tap anywhere to inspect" : "Hold anywhere, let go to start")
					.foregroundStyle(Palette.secondaryText)
			}
		}
		.font(.subheadline)
		.animation(Motion.snappy, value: five)
	}

	private func average(_ name: String, _ time: Double) -> some View {
		HStack(spacing: 6) {
			Text(name).foregroundStyle(Palette.secondaryText.opacity(0.7))
			Text(TimeFormat.string(time, decimals: model.decimals))
				.font(model.font.font(size: 15, relativeTo: .subheadline))
				.foregroundStyle(Palette.secondaryText)
				.contentTransition(.numericText())
		}
		.accessibilityElement(children: .combine)
	}

	private func change(_ delta: Double) -> some View {
		let isFaster = delta < 0
		let amount = TimeFormat.string(abs(delta), decimals: model.decimals)
		return Text("\(isFaster ? "−" : "+")\(amount)")
			.font(model.font.font(size: 15, weight: .medium, relativeTo: .subheadline))
			.foregroundStyle(isFaster ? Palette.green : Palette.secondaryText)
			.accessibilityLabel("\(amount) \(isFaster ? "faster" : "slower") than your average of 5")
	}
}
