import CubeDeskCore
import SwiftUI

struct EventCell: View {
	static let outset: CGFloat = 12

	let event: EventType
	let isSelected: Bool
	@ScaledMetric(relativeTo: .body) private var iconSize: CGFloat = 28
	@Environment(\.dynamicTypeSize) private var dynamicTypeSize

	var body: some View {
		HStack(spacing: Spacing.m) {
			EventIcon(event: event, size: min(iconSize, 48), isLit: isSelected)
				.opacity(isSelected ? 1 : 0.85)
			Text(event.name)
				.font(.system(.subheadline, weight: .medium))
				.foregroundStyle(Palette.text)
				.lineLimit(dynamicTypeSize.isAccessibilitySize ? 2 : 1)
				.multilineTextAlignment(.leading)
				.minimumScaleFactor(0.75)
			Spacer(minLength: 0)
		}
		.padding(.horizontal, Self.outset)
		.padding(.vertical, Spacing.s)
		.frame(minHeight: 52)
		.chosen(isSelected)
		.contentShape(.rect)
		.accessibilityElement(children: .combine)
		.accessibilityAddTraits(isSelected ? .isSelected : [])
	}
}

struct EventGrid: View {
	let events: [EventType]
	let selection: String?
	let choose: (EventType) -> Void
	@Environment(\.dynamicTypeSize) private var dynamicTypeSize

	var body: some View {
		let column = GridItem(dynamicTypeSize.isAccessibilitySize ? .flexible() : .adaptive(minimum: 150), spacing: Spacing.xs)
		LazyVGrid(columns: [column], spacing: 2) {
			ForEach(events) { event in
				Button { choose(event) } label: { EventCell(event: event, isSelected: event.id == selection) }
					.buttonStyle(PressFadeStyle())
			}
		}
	}
}
