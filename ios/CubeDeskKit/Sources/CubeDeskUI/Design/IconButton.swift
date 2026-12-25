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
			.buttonStyle(PressFadeStyle())
			.accessibilityLabel(title)
	}
}

public struct IconButtonLabel: View {
	private let systemImage: String
	private let isOn: Bool

	public init(systemImage: String, isOn: Bool = false) {
		self.systemImage = systemImage
		self.isOn = isOn
	}

	public var body: some View {
		Image(systemName: systemImage)
			.font(.system(size: 15, weight: .medium))
			.foregroundStyle(isOn ? Palette.onAccent : Palette.text)
			.contentTransition(.symbolEffect(.replace))
			.frame(width: ControlHeight.small, height: ControlHeight.small)
			.background(isOn ? Palette.white : .clear, in: .rect(cornerRadius: Radius.control, style: .continuous))
			.outlined(color: isOn ? .clear : Palette.border)
			.contentShape(.rect.inset(by: -4))
	}
}
