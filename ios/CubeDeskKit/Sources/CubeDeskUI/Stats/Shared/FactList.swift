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
				let layout = typeSize.isAccessibilitySize
					? AnyLayout(VStackLayout(alignment: .leading, spacing: Spacing.xs))
					: AnyLayout(HStackLayout(alignment: .firstTextBaseline, spacing: Spacing.m))
				layout {
					Text(fact.label)
						.font(.system(.body, weight: .medium))
						.foregroundStyle(Palette.text)
						.frame(maxWidth: .infinity, alignment: .leading)
					if let detail = fact.detail {
						Text(detail)
							.font(.system(.subheadline, weight: .medium))
							.foregroundStyle(Palette.secondaryText)
					}
					Text(fact.value)
						.numerals(24)
						.foregroundStyle(Palette.text)
						.contentTransition(.numericText())
				}
				.lineLimit(1)
				.minimumScaleFactor(0.7)
				.frame(minHeight: 52)
				.accessibilityElement(children: .combine)
				if fact.id != facts.last?.id { Hairline() }
			}
		}
	}
}
