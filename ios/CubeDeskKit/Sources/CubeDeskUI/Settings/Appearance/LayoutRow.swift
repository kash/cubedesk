import CubeDeskCore
import SwiftUI

struct LayoutRow: View {
	static let scrollID = "layout"
	@Environment(AppModel.self) private var model
	@State private var background: Image?

	var body: some View {
		VStack(alignment: .leading, spacing: Spacing.l) {
			SettingLabel("Layout")
			HStack(alignment: .bottom, spacing: Spacing.xl) {
				choice(.portrait, title: "Portrait")
				choice(.landscape, title: "Landscape")
			}
		}
		.settingRow()
		.loadsThumbnail(of: model.environment.timerBackground.imageURL, into: $background)
	}

	private var selection: DeviceSettings.TimerLayout { model.settings.device.timerLayout }

	private func choice(_ layout: DeviceSettings.TimerLayout, title: String) -> some View {
		let isSelected = layout == selection
		return Button { choose(layout) } label: {
			VStack(alignment: .leading, spacing: Spacing.m) {
				PhoneIllustration(
					isLandscape: layout == .landscape, isSelected: isSelected,
					time: TimeFormat.string(12.3456, decimals: model.settings.timerDecimalPoints),
					font: TimerFont(family: model.settings.device.timerFont), background: background
				)
				Text(title)
					.font(.system(.subheadline, weight: .semibold))
					.foregroundStyle(isSelected ? Palette.text : Palette.secondaryText)
					.lineLimit(1)
					.minimumScaleFactor(0.5)
			}
			.contentShape(.rect)
		}
		.buttonStyle(PressFadeStyle())
		.accessibilityLabel(title)
		.accessibilityAddTraits(isSelected ? .isSelected : [])
	}

	private func choose(_ layout: DeviceSettings.TimerLayout) {
		if layout == selection { return }
		Haptics.shared.select()
		withAnimation(Motion.snappy) { model.settings.device.timerLayout = layout }
	}
}
