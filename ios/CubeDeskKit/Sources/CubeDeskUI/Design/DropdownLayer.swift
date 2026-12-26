import SwiftUI

struct DropdownLayer: View {
	private static let gap: CGFloat = 6
	private static let margin: CGFloat = 12

	let center: DropdownCenter
	@Environment(\.accessibilityReduceMotion) private var reduceMotion

	var body: some View {
		GeometryReader { proxy in
			let bounds = proxy.frame(in: .global)
			ZStack {
				if let menu = center.menu {
					Color.clear
						.contentShape(.rect)
						.gesture(DragGesture(minimumDistance: 0).onChanged { _ in center.dismiss() })
						.accessibilityHidden(true)
					panel(menu, in: bounds, insets: proxy.safeAreaInsets)
						.transition(transition(for: menu, in: bounds))
				}
			}
			.onChange(of: proxy.size) { center.dismiss() }
		}
		.ignoresSafeArea()
		.animation(.easeOut(duration: center.menu == nil ? 0.1 : 0.14), value: center.menu?.id)
	}

	private func panel(_ menu: DropdownCenter.Menu, in bounds: CGRect, insets: EdgeInsets) -> some View {
		let source = menu.source.offsetBy(dx: -bounds.minX, dy: -bounds.minY)
		let anchor = anchor(for: menu, in: bounds)
		let top = source.maxY + Self.gap
		let bottom = bounds.height - source.minY + Self.gap
		let room = anchor.y == 0
			? bounds.height - top - max(insets.bottom, Self.margin)
			: bounds.height - bottom - max(insets.top, Self.margin)
		let leading = max((menu.leading ?? menu.source.minX) - bounds.minX, max(insets.leading, Self.margin))
		let trailing = max(bounds.width - source.maxX, max(insets.trailing, Self.margin))
		let width = anchor.x == 0
			? bounds.width - leading - max(insets.trailing, Self.margin)
			: bounds.width - trailing - max(insets.leading, Self.margin)

		return DropdownPanel(menu: menu, maxWidth: width, maxHeight: max(room, 120), dismiss: center.dismiss)
			.padding(anchor.y == 0 ? .top : .bottom, anchor.y == 0 ? top : bottom)
			.padding(anchor.x == 0 ? .leading : .trailing, anchor.x == 0 ? leading : trailing)
			.frame(
				maxWidth: .infinity, maxHeight: .infinity,
				alignment: Alignment(
					horizontal: anchor.x == 0 ? .leading : .trailing, vertical: anchor.y == 0 ? .top : .bottom
				)
			)
	}

	private func anchor(for menu: DropdownCenter.Menu, in bounds: CGRect) -> UnitPoint {
		UnitPoint(x: menu.leading != nil || menu.source.midX < bounds.midX ? 0 : 1, y: menu.source.midY < bounds.midY ? 0 : 1)
	}

	private func transition(for menu: DropdownCenter.Menu, in bounds: CGRect) -> AnyTransition {
		if reduceMotion { return .opacity }
		if menu.leading != nil {
			return .asymmetric(
				insertion: .offset(y: -Self.gap).combined(with: .opacity),
				removal: .opacity
			)
		}
		return .asymmetric(
			insertion: .scale(scale: 0.94, anchor: anchor(for: menu, in: bounds)).combined(with: .opacity),
			removal: .opacity
		)
	}
}

private struct DropdownPanel: View {
	private static let radius: CGFloat = 16
	private static let inset: CGFloat = 5

	let menu: DropdownCenter.Menu
	let maxWidth: CGFloat
	let maxHeight: CGFloat
	let dismiss: () -> Void
	@AccessibilityFocusState private var isFocused: Bool

	var body: some View {
		ScrollViewReader { reader in
			ScrollView {
				rows
			}
			.scrollIndicators(.hidden)
			.scrollBounceBehavior(.basedOnSize)
			.onAppear { if let selected { reader.scrollTo(selected, anchor: .center) } }
		}
		.frame(minWidth: min(196, maxWidth), maxWidth: min(300, maxWidth), maxHeight: maxHeight)
		.fixedSize()
		.background(Palette.sheet, in: .rect(cornerRadius: Self.radius, style: .continuous))
		.overlay {
			RoundedRectangle(cornerRadius: Self.radius, style: .continuous)
				.strokeBorder(Palette.line, lineWidth: 1)
				.allowsHitTesting(false)
		}
		.clipShape(.rect(cornerRadius: Self.radius, style: .continuous))
		.shadow(color: .black.opacity(0.5), radius: 18, y: 8)
		.dynamicTypeSize(...DynamicTypeSize.accessibility1)
		.accessibilityElement(children: .contain)
		.accessibilityAddTraits(.isModal)
		.accessibilityAction(.escape, dismiss)
		.accessibilityFocused($isFocused)
		.onAppear { isFocused = true }
	}

	private var selected: Int? {
		var index = 0
		for section in menu.sections {
			for item in section.items {
				if item.isSelected { return index }
				index += 1
			}
		}
		return nil
	}

	private var rows: some View {
		let starts = menu.sections.reduce(into: [0]) { $0.append(($0.last ?? 0) + $1.items.count) }
		return VStack(alignment: .leading, spacing: 0) {
			ForEach(Array(menu.sections.enumerated()), id: \.offset) { index, section in
				if index > 0 {
					Hairline().padding(.vertical, Self.inset)
				}
				if let title = section.title {
					Text(title)
						.font(.system(.caption, weight: .medium))
						.foregroundStyle(Palette.tertiaryText)
						.padding(.horizontal, Spacing.m)
						.padding(.top, Spacing.xs)
						.padding(.bottom, 2)
						.accessibilityAddTraits(.isHeader)
				}
				ForEach(Array(section.items.enumerated()), id: \.offset) { offset, item in
					DropdownRow(item: item) {
						dismiss()
						item.action()
					}
					.id(starts[index] + offset)
				}
			}
		}
		.padding(Self.inset)
	}
}

private struct DropdownRow: View {
	let item: DropdownItem
	let choose: () -> Void

	var body: some View {
		Button(action: choose) {
			HStack(spacing: Spacing.m) {
				if let event = item.event {
					EventIcon(event: event, size: 22, isLit: item.isSelected)
				} else if let symbol = item.systemImage {
					Image(systemName: symbol)
						.font(.system(.footnote, weight: .medium))
						.foregroundStyle(Palette.secondaryText)
						.frame(width: 20)
				}
				Text(item.title)
					.font(.system(.subheadline))
					.foregroundStyle(Palette.text)
					.lineLimit(1)
				Spacer(minLength: Spacing.l)
				Image(systemName: "checkmark")
					.font(.system(.caption, weight: .semibold))
					.foregroundStyle(Palette.text)
					.opacity(item.isSelected ? 1 : 0)
			}
			.padding(.horizontal, Spacing.m)
			.frame(maxWidth: .infinity, minHeight: 40, alignment: .leading)
			.contentShape(.rect)
		}
		.buttonStyle(DropdownRowStyle())
		.disabled(item.isDisabled)
		.accessibilityAddTraits(item.isSelected ? .isSelected : [])
	}
}

private struct DropdownRowStyle: ButtonStyle {
	@Environment(\.isEnabled) private var isEnabled

	func makeBody(configuration: Configuration) -> some View {
		configuration.label
			.background(
				Palette.white.opacity(configuration.isPressed ? 0.09 : 0),
				in: .rect(cornerRadius: 11, style: .continuous)
			)
			.opacity(isEnabled ? 1 : 0.35)
	}
}
