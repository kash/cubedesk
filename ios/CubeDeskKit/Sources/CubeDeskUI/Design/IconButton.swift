import SwiftUI

public struct IconButton: View {
	private let title: String
	private let systemImage: String
	private let action: () -> Void

	public init(_ title: String, systemImage: String, action: @escaping () -> Void) {
		self.title = title
		self.systemImage = systemImage
		self.action = action
	}

	public var body: some View {
		Button(action: action) { IconButtonLabel(systemImage: systemImage) }
			.buttonStyle(.plain)
			.accessibilityLabel(title)
	}
}

public struct IconButtonLabel: View {
	private let systemImage: String

	public init(systemImage: String) {
		self.systemImage = systemImage
	}

	public var body: some View {
		Image(systemName: systemImage)
			.font(.system(size: 17, weight: .semibold))
			.foregroundStyle(Palette.text)
			.contentTransition(.symbolEffect(.replace))
			.frame(width: ControlHeight.compact, height: ControlHeight.compact)
			.contentShape(.circle)
			.glass(in: .circle, isInteractive: true)
	}
}
