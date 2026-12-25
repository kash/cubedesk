import CubeDeskCore
import SwiftUI

struct LayoutRow: View {
	static let scrollID = "layout"
	@Environment(AppModel.self) private var model
	@State private var background: Image?

	var body: some View {
		VStack(alignment: .leading, spacing: Spacing.l) {
			SettingLabel("Layout")
			HStack(spacing: Spacing.m) {
				choice(.portrait, title: "Portrait")
				choice(.landscape, title: "Landscape")
			}
		}
		.padding(.vertical, Spacing.s)
		.animation(Motion.snappy, value: selection)
		.sensoryFeedback(.selection, trigger: selection)
		.loadsThumbnail(of: model.environment.timerBackground.imageURL, into: $background)
	}

	private var selection: DeviceSettings.TimerLayout { model.settings.device.timerLayout }

	private func choice(_ layout: DeviceSettings.TimerLayout, title: String) -> some View {
		let isSelected = layout == selection
		return Button {
			model.settings.device.timerLayout = layout
		} label: {
			VStack(spacing: Spacing.m) {
				PhoneIllustration(
					isLandscape: layout == .landscape, isSelected: isSelected,
					time: TimeFormat.string(12.3456, decimals: model.settings.timerDecimalPoints),
					font: TimerFont(family: model.settings.device.timerFont), background: background
				)
				.frame(height: PhoneIllustration.length)
				Text(title)
					.font(.subheadline.weight(.medium))
					.foregroundStyle(isSelected ? Palette.text : Palette.secondaryText)
					.lineLimit(1)
					.minimumScaleFactor(0.5)
			}
			.frame(maxWidth: .infinity)
			.contentShape(.rect)
		}
		.buttonStyle(.plain)
		.accessibilityLabel(title)
		.accessibilityAddTraits(isSelected ? .isSelected : [])
	}
}
