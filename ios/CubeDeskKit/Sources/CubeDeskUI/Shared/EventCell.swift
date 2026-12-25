import CubeDeskCore
import SwiftUI

struct EventCell<Trailing: View>: View {
	static var outset: CGFloat { 14 }

	let event: EventType
	var detail: String?
	let isSelected: Bool
	@ViewBuilder let trailing: Trailing
	@ScaledMetric(relativeTo: .body) private var iconSize: CGFloat = 30

	var body: some View {
		HStack(spacing: Spacing.m) {
			EventIcon(event: event, size: min(iconSize, 48), isLit: isSelected)
				.opacity(isSelected ? 1 : 0.85)
			VStack(alignment: .leading, spacing: 2) {
				Text(event.name)
					.font(.system(.body, weight: .medium))
					.foregroundStyle(Palette.text)
					.minimumScaleFactor(0.8)
				if let detail {
					Text(detail)
						.font(.footnote.monospacedDigit())
						.foregroundStyle(Palette.secondaryText)
				}
			}
			.multilineTextAlignment(.leading)
			Spacer(minLength: 0)
			trailing
		}
		.padding(.horizontal, Self.outset)
		.padding(.vertical, Spacing.s)
		.frame(minHeight: detail == nil ? 54 : 64)
		.background { if isSelected { Color.clear.panel() } }
		.contentShape(.rect)
		.accessibilityElement(children: .combine)
		.accessibilityAddTraits(isSelected ? .isSelected : [])
	}
}

extension EventCell where Trailing == EmptyView {
	init(event: EventType, isSelected: Bool) {
		self.init(event: event, isSelected: isSelected) { EmptyView() }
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
