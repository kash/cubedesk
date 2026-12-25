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
			.background(Palette.white, in: .capsule)
			.contentShape(.capsule)
			.opacity(isEnabled ? (configuration.isPressed ? 0.85 : 1) : 0.3)
			.scaleEffect(configuration.isPressed ? 0.97 : 1)
			.animation(Motion.press, value: configuration.isPressed)
			.animation(Motion.fade, value: isEnabled)
	}
}

public struct SecondaryButtonStyle: ButtonStyle {
	@Environment(\.isEnabled) private var isEnabled

	public init() {}

	public func makeBody(configuration: Configuration) -> some View {
		configuration.label
			.font(.system(.body, weight: .semibold))
			.foregroundStyle(Palette.text)
			.multilineTextAlignment(.center)
			.padding(.horizontal, Spacing.xl)
			.padding(.vertical, Spacing.m)
			.frame(maxWidth: .infinity, minHeight: ControlHeight.regular)
			.background(configuration.isPressed ? Palette.pressed : Palette.raised, in: .capsule)
			.contentShape(.capsule)
			.opacity(isEnabled ? 1 : 0.3)
			.scaleEffect(configuration.isPressed ? 0.97 : 1)
			.animation(Motion.press, value: configuration.isPressed)
			.animation(Motion.fade, value: isEnabled)
	}
}

public struct QuietButtonStyle: ButtonStyle {
	@Environment(\.isEnabled) private var isEnabled

	public init() {}

	public func makeBody(configuration: Configuration) -> some View {
		configuration.label
			.font(.system(.subheadline, weight: .semibold))
			.foregroundStyle(configuration.isPressed ? Palette.text : Palette.secondaryText)
			.padding(.horizontal, Spacing.m)
			.frame(minWidth: ControlHeight.compact, minHeight: ControlHeight.compact)
			.contentShape(.rect)
			.opacity(isEnabled ? 1 : 0.3)
			.animation(Motion.press, value: configuration.isPressed)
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
			.font(.system(.body, weight: .semibold))
			.lineLimit(1)
			.minimumScaleFactor(0.6)
			.foregroundStyle(isOn ? Palette.onAccent : Palette.text)
			.frame(maxWidth: .infinity, minHeight: ControlHeight.regular)
			.background(isOn ? tint : configuration.isPressed ? Palette.pressed : Palette.raised, in: .capsule)
			.contentShape(.capsule)
			.scaleEffect(configuration.isPressed ? 0.96 : 1)
			.animation(Motion.press, value: configuration.isPressed)
			.animation(Motion.snappy, value: isOn)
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
