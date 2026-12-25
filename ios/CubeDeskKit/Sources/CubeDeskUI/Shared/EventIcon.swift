import CubeDeskCore
import SwiftUI

struct EventIcon: View {
	let event: EventType
	let size: CGFloat
	var isLit = false

	var body: some View {
		ZStack {
			PuzzleIconView(id: puzzle)
			PuzzleIconView(id: puzzle, look: .solved).opacity(isLit && puzzle != "none" ? 1 : 0)
		}
		.overlay(alignment: .bottomTrailing) { if let badge { mark(badge) } }
		.compositingGroup()
		.frame(width: size, height: size)
		.accessibilityHidden(true)
	}

	private func mark(_ symbol: String) -> some View {
		Image(systemName: symbol)
			.font(.system(size: size * 0.27, weight: .bold))
			.foregroundStyle(Palette.text)
			.frame(width: size * 0.44, height: size * 0.44)
			.background { Circle().blendMode(.destinationOut) }
			.offset(x: size * 0.08, y: size * 0.04)
	}

	private var puzzle: String {
		if event.id == "333mirror" { return event.id }
		return event.scramble == "333bl" ? "333" : event.scramble
	}

	private var badge: String? {
		switch event.id {
		case "333oh", "222oh": "hand.raised.fill"
		case "333bl": "eye.slash.fill"
		default: nil
		}
	}
}
