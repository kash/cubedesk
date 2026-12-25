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
				let layout =
					typeSize.isAccessibilitySize
					? AnyLayout(VStackLayout(alignment: .leading, spacing: Spacing.xs))
					: AnyLayout(HStackLayout(alignment: .firstTextBaseline, spacing: Spacing.m))
				layout {
					Text(fact.label)
						.foregroundStyle(Palette.secondaryText)
						.frame(maxWidth: .infinity, alignment: .leading)
					HStack(alignment: .firstTextBaseline, spacing: Spacing.s) {
						if let detail = fact.detail {
							Text(detail).foregroundStyle(Palette.tertiaryText)
						}
						Text(fact.value)
							.foregroundStyle(Palette.text)
							.contentTransition(.numericText())
					}
					.monospacedDigit()
				}
				.font(.body)
				.padding(.vertical, Spacing.m)
				.accessibilityElement(children: .combine)
				if fact.id != facts.last?.id { Hairline() }
			}
		}
	}
}

struct Hairline: View {
	var body: some View {
		Rectangle().fill(Palette.line).frame(height: 0.5)
	}
}
