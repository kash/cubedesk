import CubeDeskCore
import SwiftUI

struct DecimalsRow: View {
	@Environment(AppModel.self) private var model

	var body: some View {
		VStack(alignment: .leading, spacing: Spacing.m) {
			SettingLabel("Decimal places")
			LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: Spacing.s), count: 2), spacing: Spacing.s) {
				ForEach(0...3, id: \.self) { places in
					Button { choose(places) } label: { tile(places) }
						.buttonStyle(PressFadeStyle())
						.accessibilityLabel(places == 1 ? "1 decimal place" : "\(places) decimal places")
						.accessibilityAddTraits(places == selection ? .isSelected : [])
				}
			}
			.accessibilityElement(children: .contain)
			.accessibilityLabel("Decimal places")
		}
		.settingRow()
	}

	private var selection: Int { model.settings.timerDecimalPoints }

	private func tile(_ places: Int) -> some View {
		let isSelected = places == selection
		let shape = RoundedRectangle(cornerRadius: Radius.card, style: .continuous)
		return Text(TimeFormat.string(12.3456, decimals: places))
			.font(TimerFont(family: model.settings.device.timerFont).font(size: 19, relativeTo: .body))
			.foregroundStyle(isSelected ? Palette.text : Palette.secondaryText)
			.lineLimit(1)
			.minimumScaleFactor(0.7)
			.frame(maxWidth: .infinity, minHeight: 52)
			.background(isSelected ? Palette.white.opacity(0.08) : .clear, in: shape)
			.overlay { shape.strokeBorder(isSelected ? Palette.white.opacity(0.5) : Palette.line, lineWidth: 1) }
			.contentShape(shape)
			.dynamicTypeSize(...DynamicTypeSize.xxLarge)
	}

	private func choose(_ places: Int) {
		if places == selection { return }
		Haptics.shared.select()
		withAnimation(Motion.snappy) { model.settings.update { $0.timerDecimalPoints = places } }
	}
}
