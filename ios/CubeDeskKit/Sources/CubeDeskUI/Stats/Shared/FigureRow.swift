import SwiftUI

struct StatFigure: Identifiable, Hashable {
	let name: String
	let value: String

	var id: String { name }
}

struct FigureRow: View {
	let figures: [StatFigure]
	@Environment(\.dynamicTypeSize) private var typeSize

	var body: some View {
		let layout = typeSize.isAccessibilitySize
			? AnyLayout(VStackLayout(alignment: .leading, spacing: Spacing.l))
			: AnyLayout(HStackLayout(alignment: .top, spacing: Spacing.m))
		layout {
			ForEach(figures) { figure in
				VStack(alignment: .leading, spacing: 2) {
					Text(figure.name).font(.system(.footnote)).foregroundStyle(Palette.secondaryText)
					Text(figure.value).numerals(22, relativeTo: .title2)
				}
					.fixedSize(horizontal: false, vertical: true)
					.frame(maxWidth: .infinity, alignment: .leading)
					.accessibilityElement(children: .combine)
			}
		}
	}
}
