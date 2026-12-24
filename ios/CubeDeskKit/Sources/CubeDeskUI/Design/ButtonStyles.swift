import SwiftUI

public struct PrimaryButtonStyle: ButtonStyle {
	@Environment(\.isEnabled) private var isEnabled

	public init() {}

	public func makeBody(configuration: Configuration) -> some View {
		configuration.label
			.font(.body.weight(.semibold))
			.foregroundStyle(Palette.onAccent)
			.multilineTextAlignment(.center)
			.padding(.horizontal, Spacing.xl)
			.padding(.vertical, Spacing.m)
			.frame(maxWidth: .infinity, minHeight: ControlHeight.regular)
			.background(Palette.white, in: .capsule)
			.contentShape(.capsule)
			.opacity(isEnabled ? (configuration.isPressed ? 0.85 : 1) : 0.35)
			.scaleEffect(configuration.isPressed ? 0.975 : 1)
			.animation(Motion.press, value: configuration.isPressed)
			.animation(Motion.fade, value: isEnabled)
	}
}

public struct SecondaryButtonStyle: ButtonStyle {
	@Environment(\.isEnabled) private var isEnabled

	public init() {}

	public func makeBody(configuration: Configuration) -> some View {
		configuration.label
			.font(.body.weight(.semibold))
			.foregroundStyle(Palette.text)
			.multilineTextAlignment(.center)
			.padding(.horizontal, Spacing.xl)
			.padding(.vertical, Spacing.m)
			.frame(maxWidth: .infinity, minHeight: ControlHeight.regular)
			.background(configuration.isPressed ? Palette.pressed : Palette.raised, in: .capsule)
			.contentShape(.capsule)
			.opacity(isEnabled ? 1 : 0.35)
			.scaleEffect(configuration.isPressed ? 0.975 : 1)
			.animation(Motion.press, value: configuration.isPressed)
			.animation(Motion.fade, value: isEnabled)
	}
}

public struct QuietButtonStyle: ButtonStyle {
	@Environment(\.isEnabled) private var isEnabled

	public init() {}

	public func makeBody(configuration: Configuration) -> some View {
		configuration.label
			.font(.subheadline.weight(.medium))
			.foregroundStyle(configuration.isPressed ? Palette.text : Palette.secondaryText)
			.padding(.horizontal, Spacing.m)
			.frame(minWidth: ControlHeight.compact, minHeight: ControlHeight.compact)
			.contentShape(.rect)
			.opacity(isEnabled ? 1 : 0.35)
			.animation(Motion.press, value: configuration.isPressed)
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
