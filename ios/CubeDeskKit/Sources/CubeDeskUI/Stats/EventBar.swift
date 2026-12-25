import CubeDeskCore
import SwiftUI

struct EventBar: View {
	let events: [EventType]
	let selection: String?
	let onSelect: (String?) -> Void
	@Namespace private var namespace

	var body: some View {
		ViewThatFits(in: .horizontal) {
			row
			scrollingRow
		}
		.dynamicTypeSize(...DynamicTypeSize.accessibility1)
		.accessibilityElement(children: .contain)
		.accessibilityLabel("Events")
	}

	private var row: some View {
		HStack(spacing: 2) {
			item("All events", id: nil)
			ForEach(events) { item($0.name, id: $0.id) }
		}
		.padding(4)
	}

	private var scrollingRow: some View {
		ScrollViewReader { proxy in
			ScrollView(.horizontal) { row }
				.scrollIndicators(.hidden)
				.clipShape(.capsule)
				.fixedSize(horizontal: false, vertical: true)
				.onAppear { proxy.scrollTo(selection ?? "", anchor: .center) }
				.onChange(of: selection) {
					withAnimation(Motion.snappy) { proxy.scrollTo(selection ?? "", anchor: .center) }
				}
		}
	}

	private func item(_ name: String, id: String?) -> some View {
		let isSelected = id == selection
		return Button {
			if isSelected { return }
			Haptics.shared.select()
			onSelect(id)
		} label: {
			Text(name)
				.font(.subheadline.weight(.semibold))
				.foregroundStyle(isSelected ? Palette.onAccent : Palette.text)
				.lineLimit(1)
				.truncationMode(.tail)
				.frame(maxWidth: 180)
				.fixedSize()
				.padding(.horizontal, 16)
				.frame(minWidth: 44, minHeight: 44)
				.background {
					if isSelected {
						Capsule().fill(Palette.white).matchedGeometryEffect(id: "selection", in: namespace)
					}
				}
				.contentShape(.capsule)
		}
		.buttonStyle(.plain)
		.accessibilityAddTraits(isSelected ? .isSelected : [])
		.id(id ?? "")
	}
}
