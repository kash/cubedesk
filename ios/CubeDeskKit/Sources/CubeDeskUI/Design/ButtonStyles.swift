import SwiftUI

public struct PrimaryButtonStyle: ButtonStyle {
	@Environment(\.isEnabled) private var isEnabled

	public init() {}

	public func makeBody(configuration: Configuration) -> some View {
		configuration.label
			.font(.system(.body, weight: .semibold))
			.foregroundStyle(Palette.onAccent)
			.multilineTextAlignment(.center)
			.padding(.horizontal, Spacing.xl)
			.padding(.vertical, Spacing.m)
			.frame(maxWidth: .infinity, minHeight: ControlHeight.regular)
			.background(Palette.white, in: .rect(cornerRadius: Radius.field, style: .continuous))
			.contentShape(.rect)
			.opacity(isEnabled ? (configuration.isPressed ? 0.8 : 1) : 0.3)
			.animation(configuration.isPressed ? nil : Motion.fade, value: configuration.isPressed)
			.animation(Motion.fade, value: isEnabled)
	}
}

public struct SecondaryButtonStyle: ButtonStyle {
	@Environment(\.isEnabled) private var isEnabled

	public init() {}

	public func makeBody(configuration: Configuration) -> some View {
		configuration.label
			.font(.system(.body, weight: .medium))
			.foregroundStyle(Palette.text)
			.multilineTextAlignment(.center)
			.padding(.horizontal, Spacing.xl)
			.padding(.vertical, Spacing.m)
			.frame(maxWidth: .infinity, minHeight: ControlHeight.regular)
			.outlined(isPressed: configuration.isPressed, radius: Radius.field)
			.opacity(isEnabled ? 1 : 0.3)
			.animation(Motion.fade, value: isEnabled)
	}
}

public struct QuietButtonStyle: ButtonStyle {
	@Environment(\.isEnabled) private var isEnabled

	public init() {}

	public func makeBody(configuration: Configuration) -> some View {
		configuration.label
			.font(.system(.subheadline, weight: .medium))
			.foregroundStyle(configuration.isPressed ? Palette.text : Palette.secondaryText)
			.padding(.horizontal, Spacing.m)
			.frame(minWidth: ControlHeight.compact, minHeight: ControlHeight.compact)
			.contentShape(.rect)
			.opacity(isEnabled ? 1 : 0.3)
			.animation(Motion.fade, value: configuration.isPressed)
	}
}

public struct OutlineButtonStyle: ButtonStyle {
	@Environment(\.isEnabled) private var isEnabled

	public init() {}

	public func makeBody(configuration: Configuration) -> some View {
		configuration.label
			.font(.system(.subheadline, weight: .medium))
			.foregroundStyle(Palette.text)
			.padding(.horizontal, 13)
			.frame(minWidth: ControlHeight.small, minHeight: ControlHeight.small)
			.outlined(isPressed: configuration.isPressed)
			.contentShape(.rect.inset(by: -4))
			.opacity(isEnabled ? 1 : 0.3)
	}
}

public struct ToggleButtonStyle: ButtonStyle {
	private let isOn: Bool
	private let tint: Color

	public init(isOn: Bool, tint: Color = Palette.white) {
		self.isOn = isOn
		self.tint = tint
	}

	public func makeBody(configuration: Configuration) -> some View {
		configuration.label
			.font(.system(.subheadline, weight: .medium))
			.lineLimit(1)
			.minimumScaleFactor(0.6)
			.foregroundStyle(isOn ? tint : Palette.text)
			.frame(maxWidth: .infinity, minHeight: ControlHeight.compact)
			.background(isOn ? tint.opacity(0.14) : .clear, in: .rect(cornerRadius: Radius.control, style: .continuous))
			.outlined(isPressed: configuration.isPressed, color: isOn ? tint.opacity(0.5) : Palette.border)
			.animation(Motion.fade, value: isOn)
	}
}

public extension View {
	func outlined(
		isPressed: Bool = false, radius: CGFloat = Radius.control, color: Color = Palette.border
	) -> some View {
		let shape = RoundedRectangle(cornerRadius: radius, style: .continuous)
		return background(isPressed ? Palette.raised : .clear, in: shape)
			.overlay { shape.strokeBorder(color, lineWidth: 1) }
			.contentShape(shape)
			.animation(isPressed ? nil : Motion.fade, value: isPressed)
	}
}

public extension ButtonStyle where Self == PrimaryButtonStyle {
	static var primary: PrimaryButtonStyle { PrimaryButtonStyle() }
}

public extension ButtonStyle where Self == SecondaryButtonStyle {
	static var secondary: SecondaryButtonStyle { SecondaryButtonStyle() }
}

public extension ButtonStyle where Self == QuietButtonStyle {
	static var quiet: QuietButtonStyle { QuietButtonStyle() }
}

public extension ButtonStyle where Self == OutlineButtonStyle {
	static var outline: OutlineButtonStyle { OutlineButtonStyle() }
}

public struct PressFadeStyle: ButtonStyle {
	public init() {}

	public func makeBody(configuration: Configuration) -> some View {
		configuration.label
			.opacity(configuration.isPressed ? 0.5 : 1)
			.animation(configuration.isPressed ? nil : Motion.fade, value: configuration.isPressed)
	}
}
