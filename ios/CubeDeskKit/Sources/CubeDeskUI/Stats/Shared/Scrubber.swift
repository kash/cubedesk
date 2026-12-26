import Observation
import SwiftUI

@MainActor
@Observable
final class Scrubber {
	private(set) var index: Int?
	private(set) var isActive = false

	func move(to index: Int?) {
		if index == self.index { return }
		self.index = index
		if isActive != (index != nil) { isActive = index != nil }
		if index != nil { Haptics.shared.select() }
	}

	func toggle(_ index: Int?) {
		move(to: self.index == nil ? index : nil)
	}

	func clear() {
		move(to: nil)
	}
}

extension View {
	func scrubs(_ scrubber: Scrubber, index: @escaping (CGPoint) -> Int?) -> some View {
		contentShape(.rect)
			.gesture(
				ScrubGesture(
					onMove: { scrubber.move(to: index($0)) },
					onTap: { scrubber.toggle(index($0)) },
					onEnd: { scrubber.clear() }
				)
			)
	}
}
