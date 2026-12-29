import SwiftUI

struct SwipeGuide: ViewModifier {
	let timer: TimerModel
	@Environment(\.accessibilityReduceMotion) private var reduceMotion

	func body(content: Content) -> some View {
		let drag = timer.touches.guideDrag
		content
			.blur(radius: drag == nil ? 0 : 4)
			.animation(.easeOut(duration: 0.14), value: drag != nil)
			.overlay {
				ZStack {
					if let drag {
						Color.black.opacity(0.4)
							.transition(.opacity)
						GeometryReader { proxy in
							directions(drag, in: proxy.size)
								.frame(maxWidth: .infinity, maxHeight: .infinity)
						}
						.transition(reduceMotion ? .opacity : .scale(scale: 0.76).combined(with: .opacity))
					}
				}
				.ignoresSafeArea()
				.allowsHitTesting(false)
				.accessibilityHidden(true)
				.animation(reduceMotion || drag == nil ? .easeOut(duration: 0.14) : Motion.press, value: drag != nil)
			}
	}

	private func directions(_ drag: CGSize, in size: CGSize) -> some View {
		let wide = size.width > size.height
		let x = min(size.width * 0.35, size.width / 2 - 56, wide ? 252 : 188)
		let y = min(size.height * 0.32, max(144, x * 1.22))
		let diagonal = wide ? 0.66 : 0.8
		return ZStack {
			option(.dnf, "DNF", "flag.slash.fill", x: -x * diagonal, y: -y * 0.72)
			option(.plusTwo, "+2", "stopwatch.fill", x: 0, y: -y)
			option(.clear, "Clear penalty", "eraser.fill", x: x * diagonal, y: -y * 0.72)
			option(.previous, "Previous", "backward.end.fill", x: -x, y: 0)
			option(.next, "Next", "forward.end.fill", x: x, y: 0)
			option(.delete, "Delete", "trash.fill", x: 0, y: y * 0.88)
			pointer(drag)
		}
		.offset(y: wide ? -4 : -size.height * 0.045)
		.dynamicTypeSize(...DynamicTypeSize.xLarge)
	}

	private func option(_ swipe: TimerSwipe, _ label: String, _ icon: String, x: CGFloat, y: CGFloat) -> some View {
		let active = timer.swipePreview == swipe
		let accent = swipe == .delete ? Palette.danger : Palette.chart
		return ZStack {
			Image(systemName: swipe.arrow)
				.font(.system(size: 15, weight: .semibold))
				.foregroundStyle(active ? accent : Palette.tertiaryText)
				.offset(x: x * 0.43, y: y * 0.36)
			Circle()
				.fill((active ? accent : Palette.raised).gradient)
				.overlay {
					Circle().strokeBorder(
						.linearGradient(colors: [.white.opacity(0.32), .white.opacity(0.04)], startPoint: .top, endPoint: .bottom),
						lineWidth: 1
					)
				}
				.frame(width: 56, height: 56)
				.shadow(color: accent.opacity(active ? 0.65 : 0), radius: 22)
				.overlay {
					Image(systemName: icon)
						.font(.system(size: 23, weight: .medium))
						.foregroundStyle(active ? Palette.onAccent : swipe == .delete ? Palette.danger : Palette.text)
				}
				.overlay(alignment: .bottom) {
					Text(label)
						.font(.subheadline.weight(.semibold))
						.foregroundStyle(active ? accent : Palette.text)
						.fixedSize()
						.offset(y: 26)
				}
				.scaleEffect(active && !reduceMotion ? 1.14 : 1)
				.offset(x: x, y: y)
		}
		.animation(reduceMotion ? nil : Motion.press, value: active)
	}

	private func pointer(_ drag: CGSize) -> some View {
		let threshold = drag.height > 2 * abs(drag.width) ? TimerSwipe.deleteDistance : TimerSwipe.distance
		let scale = 17 / max(threshold, hypot(drag.width, drag.height))
		let tint = timer.swipePreview == .delete ? Palette.danger : Palette.chart
		return Circle()
			.strokeBorder(Palette.border, lineWidth: 1)
			.frame(width: 46, height: 46)
			.overlay {
				Circle()
					.fill(timer.swipePreview == nil ? Palette.white : tint)
					.frame(width: 12, height: 12)
					.shadow(color: tint, radius: 6)
					.offset(x: drag.width * scale, y: drag.height * scale)
			}
	}
}
