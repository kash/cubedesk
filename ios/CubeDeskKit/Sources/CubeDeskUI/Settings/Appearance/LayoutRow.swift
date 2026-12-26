import CubeDeskCore
import SwiftUI

struct LayoutRow: View {
	static let scrollID = "layout"
	private static let pause = Duration.seconds(0.9)

	@Environment(AppModel.self) private var model
	@State private var chosen: DeviceSettings.TimerLayout?

	var body: some View {
		VStack(spacing: Spacing.l) {
			SettingLabel("Layout").frame(maxWidth: .infinity, alignment: .leading)
			PhoneIllustration(
				isLandscape: shown == .landscape,
				time: TimeFormat.string(12.3456, decimals: model.settings.timerDecimalPoints),
				font: TimerFont(family: model.settings.device.timerFont)
			)
			.frame(height: PhoneIllustration.length)
			HStack(spacing: Spacing.xs) {
				choice(.portrait, title: "Portrait")
				choice(.landscape, title: "Landscape")
			}
		}
		.settingRow()
		.task(id: chosen) {
			guard let chosen else { return }
			try? await Task.sleep(for: Self.pause)
			if Task.isCancelled { return }
			withAnimation(Motion.smooth) { model.settings.device.timerLayout = chosen }
			self.chosen = nil
		}
	}

	private var shown: DeviceSettings.TimerLayout { chosen ?? model.settings.device.timerLayout }

	private func choice(_ layout: DeviceSettings.TimerLayout, title: String) -> some View {
		let isSelected = layout == shown
		let isLandscape = layout == .landscape
		return Button { choose(layout) } label: {
			RoundedRectangle(cornerRadius: 3.5, style: .continuous)
				.strokeBorder(isSelected ? Palette.text : Palette.secondaryText, lineWidth: 1.5)
				.frame(width: isLandscape ? 21 : 12, height: isLandscape ? 12 : 21)
				.frame(width: 52, height: 36)
				.background(isSelected ? Palette.white.opacity(0.12) : .clear, in: .capsule)
				.contentShape(.rect.inset(by: -4))
		}
		.buttonStyle(PressFadeStyle())
		.accessibilityLabel(title)
		.accessibilityAddTraits(isSelected ? .isSelected : [])
	}

	private func choose(_ layout: DeviceSettings.TimerLayout) {
		if layout == shown { return }
		Haptics.shared.select()
		withAnimation(Motion.smooth) { chosen = layout == model.settings.device.timerLayout ? nil : layout }
	}
}
