import SwiftUI

struct TimerBackdrop: View {
	let url: URL?
	@State private var image: UIImage?

	var body: some View {
		Color.clear
			.overlay {
				if let image {
					Image(uiImage: image)
						.resizable()
						.scaledToFill()
						.overlay(Color.black.opacity(0.58))
						.transition(.opacity)
				}
			}
			.clipped()
			.ignoresSafeArea()
			.allowsHitTesting(false)
			.accessibilityHidden(true)
			.task(id: url) {
				let loaded = await Self.load(url)
				withAnimation(Motion.fade) { image = loaded }
			}
	}

	private nonisolated static func load(_ url: URL?) async -> UIImage? {
		guard let url else { return nil }
		return await UIImage(contentsOfFile: url.path(percentEncoded: false))?.byPreparingForDisplay()
	}
}
