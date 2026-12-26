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
						.ignoresSafeArea()
						.contentShape(.rect)
						.gesture(DragGesture(minimumDistance: 0).onChanged { _ in center.dismiss() })
						.accessibilityHidden(true)
					panel(menu, in: bounds)
						.transition(transition(for: menu, in: bounds))
				}
			}
			.onChange(of: proxy.size) { center.dismiss() }
		}
		.animation(.easeOut(duration: center.menu == nil ? 0.1 : 0.14), value: center.menu?.id)
	}

	private func panel(_ menu: DropdownCenter.Menu, in bounds: CGRect) -> some View {
		let source = menu.source.offsetBy(dx: -bounds.minX, dy: -bounds.minY)
		let anchor = anchor(for: menu, in: bounds)
		let vertical = max(Self.margin, (anchor.y == 0 ? source.maxY : bounds.height - source.minY) + Self.gap)
		let leading = (menu.leading ?? menu.source.minX) - bounds.minX
		let horizontal = max(Self.margin, anchor.x == 0 ? leading : bounds.width - source.maxX)
		let width = max(0, bounds.width - horizontal - Self.margin)
		let height = max(0, bounds.height - vertical - Self.margin)

		return DropdownPanel(menu: menu, maxWidth: width, maxHeight: height, dismiss: center.dismiss)
			.padding(anchor.y == 0 ? .top : .bottom, vertical)
			.padding(anchor.x == 0 ? .leading : .trailing, horizontal)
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
			.scrollIndicatorsFlash(onAppear: true)
			.scrollBounceBehavior(.basedOnSize)
			.onAppear { if let selected { reader.scrollTo(selected, anchor: .center) } }
		}
		.frame(minWidth: min(196, maxWidth), maxWidth: min(300, maxWidth), maxHeight: heightLimit)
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

	private var heightLimit: CGFloat {
		guard menu.sections.count == 1, menu.sections.first?.title == nil else { return maxHeight }
		let padding = 2 * Self.inset
		let count = ((maxHeight - padding) / DropdownRow.minHeight).rounded(.down)
		return count > 0 ? count * DropdownRow.minHeight + padding : maxHeight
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
	static let minHeight: CGFloat = 40

	let item: DropdownItem
	let choose: () -> Void

	var body: some View {
		Button(role: item.role, action: choose) {
			HStack(spacing: Spacing.m) {
				if let event = item.event {
					EventIcon(event: event, size: 22, isLit: item.isSelected)
				} else if let symbol = item.systemImage {
					Image(systemName: symbol)
						.font(.system(.footnote, weight: .medium))
						.foregroundStyle(item.role == .destructive ? Palette.danger : Palette.secondaryText)
						.frame(width: 20)
				}
				Text(item.title)
					.font(.system(.subheadline))
					.foregroundStyle(item.role == .destructive ? Palette.danger : Palette.text)
					.lineLimit(1)
				Spacer(minLength: Spacing.l)
				Image(systemName: "checkmark")
					.font(.system(.caption, weight: .semibold))
					.foregroundStyle(Palette.text)
					.opacity(item.isSelected ? 1 : 0)
			}
			.padding(.horizontal, Spacing.m)
			.frame(maxWidth: .infinity, minHeight: Self.minHeight, alignment: .leading)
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
