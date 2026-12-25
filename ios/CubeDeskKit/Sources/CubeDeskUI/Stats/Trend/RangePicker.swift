import SwiftUI

struct RangePicker: View {
	let ranges: [TrendRange]
	let selection: TrendRange
	let onSelect: (TrendRange) -> Void
	@Namespace private var namespace

	var body: some View {
		HStack(spacing: 0) {
			ForEach(ranges) { range in
				let isSelected = range == selection
				Button {
					Haptics.shared.select()
					onSelect(range)
				} label: {
					Text(range.label)
						.font(.subheadline.weight(.medium))
						.lineLimit(1)
						.minimumScaleFactor(0.5)
						.foregroundStyle(isSelected ? Palette.text : Palette.secondaryText)
						.frame(maxWidth: .infinity, minHeight: 36)
						.background {
							if isSelected {
								Capsule().fill(Palette.raised).matchedGeometryEffect(id: "range", in: namespace)
							}
						}
						.frame(minHeight: 44)
						.contentShape(.rect)
				}
				.buttonStyle(.plain)
				.accessibilityLabel(range.title)
				.accessibilityAddTraits(isSelected ? .isSelected : [])
			}
		}
	}
}
