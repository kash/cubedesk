import CubeDeskCore
import SwiftUI

struct TimerFontScreen: View {
	@Environment(AppModel.self) private var model
	@Environment(\.verticalSizeClass) private var verticalSizeClass

	var body: some View {
		let columns = Array(repeating: GridItem(.flexible(), spacing: Spacing.xl), count: verticalSizeClass == .compact ? 2 : 1)
		SettingsPage("Timer font", subtitle: "Changes only the digits on the timer.") {
			LazyVGrid(columns: columns, spacing: 0) {
				ForEach(TimerFont.allCases) { font in
					Button { choose(font) } label: {
						TimerFontRow(font: font, decimals: model.settings.timerDecimalPoints, isSelected: font == selection)
					}
					.buttonStyle(PressFadeStyle())
					.accessibilityLabel(font.name)
					.accessibilityAddTraits(font == selection ? .isSelected : [])
				}
			}
			.padding(.horizontal, -TimerFontRow.outset)
		}
	}

	private var selection: TimerFont { TimerFont(family: model.settings.device.timerFont) }

	private func choose(_ font: TimerFont) {
		Haptics.shared.select()
		withAnimation(Motion.snappy) { model.settings.device.timerFont = font.name }
	}
}

private struct TimerFontRow: View {
	static let outset: CGFloat = 12
	private static let capHeight: CGFloat = 60

	let font: TimerFont
	let decimals: Int
	let isSelected: Bool

	var body: some View {
		let size: CGFloat = 40
		VStack(alignment: .leading, spacing: Spacing.m) {
			RunningTime(font: font.font(size: size, weight: .medium), decimals: decimals, isRunning: isSelected)
				.foregroundStyle(isSelected ? Palette.text : Palette.secondaryText)
				.lineLimit(1)
				.minimumScaleFactor(0.4)
				.frame(maxWidth: .infinity, minHeight: Self.capHeight, maxHeight: Self.capHeight, alignment: .leading)
			Text(font.name)
				.font(.system(.subheadline, weight: .medium))
				.foregroundStyle(isSelected ? Palette.text : Palette.secondaryText)
		}
		.padding(.horizontal, Self.outset)
		.padding(.vertical, 18)
		.background { if isSelected { Color.clear.panel() } }
		.contentShape(.rect)
	}
}
