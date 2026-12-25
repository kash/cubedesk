import SwiftUI

struct PageDots: View {
	private static let pitch: CGFloat = 14

	let count: Int
	let index: Int
	let onSelect: (Int) -> Void

	var body: some View {
		HStack(spacing: 0) {
			ForEach(0..<count, id: \.self) { dot in
				Capsule()
					.fill(dot == index ? Palette.text : Palette.white.opacity(0.22))
					.frame(width: dot == index ? 14 : 6, height: 6)
					.frame(width: dot == index ? Self.pitch + 8 : Self.pitch)
			}
		}
		.frame(height: 20)
		.contentShape(.rect.inset(by: -12))
		.gesture(scrub)
		.animation(Motion.snappy, value: index)
		.accessibilityElement()
		.accessibilityLabel("Module")
		.accessibilityValue("Page \(index + 1) of \(count)")
		.accessibilityAdjustableAction { direction in
			switch direction {
			case .increment: select(index + 1)
			case .decrement: select(index - 1)
			@unknown default: break
			}
		}
		.opacity(count > 1 ? 1 : 0)
	}

	private var scrub: some Gesture {
		DragGesture(minimumDistance: 0).onChanged { drag in select(Int(drag.location.x / Self.pitch)) }
	}

	private func select(_ page: Int) {
		let page = min(max(page, 0), count - 1)
		if page != index { onSelect(page) }
	}
}
