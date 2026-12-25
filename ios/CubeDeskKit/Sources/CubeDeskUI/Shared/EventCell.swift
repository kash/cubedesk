import CubeDeskCore
import SwiftUI

struct EventCell: View {
	static let outset: CGFloat = 14

	let event: EventType
	let isSelected: Bool
	@ScaledMetric(relativeTo: .body) private var iconSize: CGFloat = 30

	var body: some View {
		HStack(spacing: Spacing.m) {
			EventIcon(event: event, size: min(iconSize, 48), isLit: isSelected)
				.opacity(isSelected ? 1 : 0.85)
			Text(event.name)
				.font(.system(.body, weight: .medium))
				.foregroundStyle(Palette.text)
				.multilineTextAlignment(.leading)
				.minimumScaleFactor(0.8)
			Spacer(minLength: 0)
		}
		.padding(.horizontal, Self.outset)
		.padding(.vertical, Spacing.s)
		.frame(minHeight: 54)
		.background { if isSelected { Color.clear.panel() } }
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
		let column = GridItem(dynamicTypeSize.isAccessibilitySize ? .flexible() : .adaptive(minimum: 150), spacing: 0)
		LazyVGrid(columns: [column], spacing: 0) {
			ForEach(events) { event in
				Button { choose(event) } label: { EventCell(event: event, isSelected: event.id == selection) }
					.buttonStyle(PressFadeStyle())
			}
		}
	}
}
