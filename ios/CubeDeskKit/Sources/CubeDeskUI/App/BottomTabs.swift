import SwiftUI

struct BottomTabs: View {
	static let height: CGFloat = 48
	static let highlight = Color.white.opacity(0.27)
	static let inactive = Color(white: 0.52)

	@Binding var selection: AppTab
	@Environment(\.layoutDirection) private var direction
	@Environment(\.accessibilityReduceMotion) private var reduceMotion
	@Environment(\.accessibilityReduceTransparency) private var reduceTransparency
	@GestureState private var dragX: CGFloat?

	private let tabs = AppTab.allCases

	var body: some View {
		GeometryReader { proxy in
			let step = max(1, proxy.size.width / CGFloat(tabs.count))
			let activeIndex = dragX.map { index(at: $0, step: step) } ?? tabs.firstIndex(of: selection) ?? 0
			let center = (CGFloat(activeIndex) + 0.5) * step
			let x = dragX.map { min(max($0, step / 2), proxy.size.width - step / 2) } ?? center
			let width = min(max(0, step - 6), 66)
			buttons(active: tabs[activeIndex])
				.modifier(TabHighlight(
					x: reduceMotion ? center : x, width: width, dragging: dragX != nil, supportsGlass: supportsGlass
				))
				.animation(reduceMotion ? nil : .easeOut(duration: 0.15), value: dragX != nil)
				.animation(reduceMotion ? nil : .easeOut(duration: 0.22), value: selection)
				.highPriorityGesture(
					DragGesture(minimumDistance: 5)
						.updating($dragX) { value, x, _ in x = value.location.x }
						.onEnded { value in
							guard proxy.frame(in: .local).insetBy(dx: -20, dy: -24).contains(value.location) else { return }
							selection = tabs[index(at: value.location.x, step: step)]
						}
				)
		}
		.frame(height: Self.height)
		.frame(maxWidth: 380)
		.padding(.horizontal, Spacing.margin)
		.frame(maxWidth: .infinity)
		.background { backdrop.allowsHitTesting(false) }
		.accessibilityElement(children: .contain)
		.accessibilityAddTraits(.isTabBar)
	}

	@ViewBuilder private var backdrop: some View {
		if reduceTransparency {
			Palette.canvas.ignoresSafeArea(edges: .bottom)
		} else {
			Rectangle()
				.fill(.ultraThinMaterial)
				.brightness(-0.12)
				.overlay(.black.opacity(0.25))
				.mask {
					LinearGradient(stops: [
						.init(color: .clear, location: 0),
						.init(color: .black.opacity(0.45), location: 0.16),
						.init(color: .black, location: 0.3)
					], startPoint: .top, endPoint: .bottom)
				}
				.padding(.top, selection == .trainer ? -Spacing.s : -Spacing.xl)
				.ignoresSafeArea(edges: [.horizontal, .bottom])
		}
	}

	private func buttons(active: AppTab) -> some View {
		HStack(spacing: 0) {
			ForEach(tabs, id: \.self) { tab in
				Button {
					if selection != tab { selection = tab }
				} label: {
					tab.icon(selected: active == tab)
						.foregroundStyle(active == tab ? Color.white : Self.inactive)
						.frame(maxWidth: .infinity, maxHeight: .infinity)
						.contentShape(.rect)
				}
				.accessibilityLabel(tab.title)
				.accessibilityAddTraits(selection == tab ? .isSelected : [])
			}
		}
		.buttonStyle(.plain)
	}

	private var supportsGlass: Bool {
		if #available(iOS 26.0, *) { return !reduceMotion && !reduceTransparency }
		return false
	}

	private func index(at x: CGFloat, step: CGFloat) -> Int {
		let index = min(max(Int(x / step), 0), tabs.count - 1)
		return direction == .rightToLeft ? tabs.count - 1 - index : index
	}
}

private struct TabHighlight: ViewModifier, Animatable {
	let target: CGFloat
	let width: CGFloat
	let supportsGlass: Bool
	var animatableData: AnimatablePair<CGFloat, CGFloat>

	init(x: CGFloat, width: CGFloat, dragging: Bool, supportsGlass: Bool) {
		target = x
		self.width = width
		self.supportsGlass = supportsGlass
		animatableData = AnimatablePair(x, dragging ? 1 : 0)
	}

	func body(content: Content) -> some View {
		let x = animatableData.first
		let dragLift = animatableData.second
		let travelLift = abs(target - x) / max(1, width / 2)
		let lift = supportsGlass ? min(1, max(travelLift, dragLift)) : 0
		content
			.background {
				Capsule()
					.fill(BottomTabs.highlight)
					.frame(width: width, height: 40)
					.opacity(1 - lift)
					.position(x: x, y: BottomTabs.height / 2)
					.transaction { $0.animation = nil }
			}
			.overlay {
				if #available(iOS 26.0, *), supportsGlass {
					Color.clear
						.frame(width: width + 12, height: 50)
						.glassEffect(.clear, in: .capsule)
						.scaleEffect(0.82 + 0.18 * lift)
						.opacity(lift)
						.position(x: x, y: BottomTabs.height / 2)
						.transaction { $0.animation = nil }
						.allowsHitTesting(false)
				}
			}
	}
}
