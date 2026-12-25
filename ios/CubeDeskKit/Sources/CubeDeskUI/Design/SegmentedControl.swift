import SwiftUI

public struct SegmentedControl<Value: Hashable>: View {
	private let options: [Value]
	private let title: (Value) -> String
	@Binding private var selection: Value
	@Namespace private var namespace

	public init(_ options: [Value], selection: Binding<Value>, title: @escaping (Value) -> String) {
		self.options = options
		self.title = title
		_selection = selection
	}

	public var body: some View {
		HStack(spacing: 0) {
			ForEach(options, id: \.self) { option in
				let isSelected = option == selection
				Button { select(option) } label: {
					Text(title(option))
						.font(.system(.subheadline, weight: .medium))
						.lineLimit(1)
						.minimumScaleFactor(0.7)
						.foregroundStyle(isSelected ? Palette.onAccent : Palette.secondaryText)
						.padding(.horizontal, Spacing.s)
						.frame(maxWidth: .infinity, minHeight: 32)
						.matchedGeometryEffect(id: option, in: namespace)
						.contentShape(.rect.inset(by: -4))
				}
				.buttonStyle(.plain)
				.accessibilityAddTraits(isSelected ? .isSelected : [])
			}
		}
		.background {
			if options.contains(selection) {
				RoundedRectangle(cornerRadius: 7, style: .continuous)
					.fill(Palette.white)
					.matchedGeometryEffect(id: selection, in: namespace, isSource: false)
			}
		}
		.padding(3)
		.outlined()
		.dynamicTypeSize(...DynamicTypeSize.xxLarge)
	}

	private func select(_ option: Value) {
		if option == selection { return }
		Haptics.shared.select()
		withAnimation(Motion.snappy) { selection = option }
	}
}
