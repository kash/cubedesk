import CubeDeskCore
import SwiftUI

struct DecimalPointsRow: View {
	private static let sampleTime = 12.3456
	@Environment(AppModel.self) private var model

	var body: some View {
		@Bindable var settings = model.settings
		VStack(spacing: Spacing.m) {
			HStack(alignment: .firstTextBaseline) {
				SettingLabel("Decimal points")
				Spacer()
				Text(TimeFormat.string(Self.sampleTime, decimals: settings.timerDecimalPoints))
					.font(TimerFont(family: settings.device.timerFont).font(size: 30, weight: .medium, relativeTo: .title))
					.foregroundStyle(Palette.text)
					.contentTransition(.numericText(value: Double(settings.timerDecimalPoints)))
					.lineLimit(1)
					.minimumScaleFactor(0.5)
					.accessibilityHidden(true)
			}
			Picker("Decimal points", selection: $settings.timerDecimalPoints) {
				ForEach(0...3, id: \.self) { Text(String($0)).tag($0) }
			}
			.pickerStyle(.segmented)
			.labelsHidden()
		}
		.padding(.vertical, Spacing.xs)
		.animation(Motion.snappy, value: settings.timerDecimalPoints)
		.sensoryFeedback(.selection, trigger: settings.timerDecimalPoints)
	}
}
