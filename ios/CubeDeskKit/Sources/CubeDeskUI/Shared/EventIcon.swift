import CubeDeskCore
import SwiftUI

struct EventIcon: View {
	let event: EventType
	let size: CGFloat
	var isLit = false

	var body: some View {
		ZStack {
			PuzzleIconView(id: puzzle)
			if isLit, puzzle != "none" { PuzzleIconView(id: puzzle, look: .solved) }
		}
		.overlay(alignment: .bottomTrailing) { if let badge { mark(badge) } }
		.compositingGroup()
		.frame(width: size, height: size)
		.accessibilityHidden(true)
	}

	private static let menuImages = NSCache<NSString, UIImage>()

	static func menuImage(for event: EventType) -> Image {
		let icon = EventIcon(event: event, size: 22)
		let key = "\(icon.puzzle)-\(icon.badge ?? "")" as NSString
		if let image = menuImages.object(forKey: key) { return Image(uiImage: image) }
		let renderer = ImageRenderer(content: icon.padding(2))
		renderer.scale = 3
		guard let image = renderer.uiImage else { return Image(systemName: "cube") }
		menuImages.setObject(image, forKey: key)
		return Image(uiImage: image)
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
