import SwiftUI

struct Fact: Identifiable, Hashable {
	let label: String
	let value: String
	var detail: String?

	var id: String { label }
}

struct FactList: View {
	let facts: [Fact]
	@Environment(\.dynamicTypeSize) private var typeSize

	var body: some View {
		VStack(spacing: 0) {
			ForEach(facts) { fact in
				if fact.id != facts.first?.id { Hairline() }
				let layout = typeSize.isAccessibilitySize
					? AnyLayout(VStackLayout(alignment: .leading, spacing: Spacing.xs))
					: AnyLayout(HStackLayout(alignment: .firstTextBaseline, spacing: Spacing.s))
				layout {
					Text(fact.label)
						.foregroundStyle(Palette.secondaryText)
						.frame(maxWidth: .infinity, alignment: .leading)
					if let detail = fact.detail {
						Text(detail).foregroundStyle(Palette.secondaryText)
					}
					Text(fact.value)
						.fontWeight(.medium)
						.foregroundStyle(Palette.text)
						.contentTransition(.numericText())
				}
				.font(.system(.subheadline))
				.monospacedDigit()
				.lineLimit(1)
				.minimumScaleFactor(0.7)
				.padding(.vertical, Spacing.s)
				.frame(minHeight: 46)
				.accessibilityElement(children: .combine)
			}
		}
	}
}
