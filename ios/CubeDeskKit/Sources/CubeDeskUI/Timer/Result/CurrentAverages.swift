import CubeDeskCore
import SwiftUI

struct CurrentAverages: View {
	let model: TimerModel

	var body: some View {
		let statistics = model.library.statistics(model.filter).value
		let five = statistics?.currentAverage(of: 5)?.time
		HStack(spacing: Spacing.l) {
			if let five {
				average("ao5", five)
				if let twelve = statistics?.currentAverage(of: 12)?.time { average("ao12", twelve) }
			} else if model.latest.solve == nil, model.input == .touch, !model.usesKeypad {
				Text(model.settings.inspection ? "Tap to start inspection" : "Touch and hold to start")
			}
		}
		.animation(Motion.snappy, value: five)
	}

	private func average(_ name: String, _ time: Double) -> some View {
		HStack(spacing: 6) {
			Text(name).foregroundStyle(Palette.tertiaryText)
			Text(TimeFormat.string(time, decimals: model.decimals)).contentTransition(.numericText())
		}
		.accessibilityElement(children: .combine)
	}
}
