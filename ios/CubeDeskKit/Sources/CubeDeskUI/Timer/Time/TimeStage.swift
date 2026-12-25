import SwiftUI

struct TimeStage: View {
	static let space = "timer"

	let model: TimerModel
	let layout: TimerLayout
	let center: CGPoint?
	@Environment(\.accessibilityReduceMotion) private var reduceMotion

	var body: some View {
		GeometryReader { proxy in
			if let center {
				let isStaged = !model.showsChrome
				let resting = layout.restingFontSize
				let active = layout.activeFontSize
				let insets = proxy.safeAreaInsets
				let middle = CGPoint(
					x: proxy.size.width / 2 + (insets.trailing - insets.leading) / 2,
					y: proxy.size.height / 2 + (insets.bottom - insets.top) / 2
				)
				TimeDisplay(model: model, maximumSize: resting, renderScale: max(active / resting, 1))
					.frame(width: proxy.size.width, height: layout.capHeight(resting) * 1.16)
					.scaleEffect(isStaged ? active / resting : 1)
					.position(isStaged ? middle : center)
					.animation(motion(isStaged), value: isStaged)
					.animation(Motion.smooth, value: center)
					.opacity(model.engine.isInspecting ? 0 : 1)
			}
		}
		.allowsHitTesting(false)
	}

	private func motion(_ isStaged: Bool) -> Animation {
		if reduceMotion { return Motion.fade }
		return isStaged ? .spring(response: 0.34, dampingFraction: 0.82) : .spring(response: 0.5, dampingFraction: 0.84)
	}
}

struct TimeCenterKey: PreferenceKey {
	static let defaultValue: CGPoint? = nil

	static func reduce(value: inout CGPoint?, nextValue: () -> CGPoint?) {
		value = nextValue() ?? value
	}
}

struct TimeSlot: View {
	let height: CGFloat

	var body: some View {
		GeometryReader { proxy in
			let frame = proxy.frame(in: .named(TimeStage.space))
			Color.clear.preference(key: TimeCenterKey.self, value: CGPoint(x: frame.midX, y: frame.midY))
		}
		.frame(height: height)
	}
}
