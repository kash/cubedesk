import SwiftUI

public struct ScreenHeader<Trailing: View>: View {
	private let title: String
	private let subtitle: String?
	private let trailing: Trailing

	public init(_ title: String, subtitle: String? = nil, @ViewBuilder trailing: () -> Trailing = { EmptyView() }) {
		self.title = title
		self.subtitle = subtitle
		self.trailing = trailing()
	}

	public var body: some View {
		HStack(alignment: .top, spacing: Spacing.s) {
			VStack(alignment: .leading, spacing: 0) {
				Text(title)
					.font(.system(size: 28, weight: .semibold))
					.tracking(-0.5)
					.foregroundStyle(Palette.text)
					.contentTransition(.opacity)
					.accessibilityAddTraits(.isHeader)
				if let subtitle {
					Text(subtitle)
						.font(.system(size: 15))
						.foregroundStyle(Palette.secondaryText)
				}
			}
			.lineLimit(1)
			.minimumScaleFactor(0.75)
			Spacer(minLength: 0)
			trailing
		}
		.dynamicTypeSize(...DynamicTypeSize.xxLarge)
		.frame(minHeight: ControlHeight.header, alignment: .top)
	}
}

public struct PressFadeStyle: ButtonStyle {
	public init() {}

	public func makeBody(configuration: Configuration) -> some View {
		configuration.label
			.opacity(configuration.isPressed ? 0.5 : 1)
			.animation(configuration.isPressed ? nil : Motion.fade, value: configuration.isPressed)
	}
}

public extension View {
	func screenHeader(@ViewBuilder _ header: () -> some View) -> some View {
		modifier(ScreenHeaderPlacement(header: header()))
	}
}

private struct ScreenHeaderPlacement<Header: View>: ViewModifier {
	let header: Header

	func body(content: Content) -> some View {
		placed(content)
			.background { Backdrop() }
			.toolbarVisibility(.hidden, for: .navigationBar)
	}

	private var bar: some View {
		header
			.padding(.horizontal, Spacing.margin)
			.padding(.top, Spacing.xs)
			.padding(.bottom, Spacing.s)
	}

	@ViewBuilder
	private func placed(_ content: Content) -> some View {
		let inset = content.safeAreaInset(edge: .top, spacing: 0) { bar.background { fade } }
		if #available(iOS 26, *) { inset.scrollEdgeEffectHidden(true, for: .top) } else { inset }
	}

	private var fade: some View {
		LinearGradient(
			stops: [
				Gradient.Stop(color: Palette.canvas, location: 0), Gradient.Stop(color: Palette.canvas, location: 0.82),
				Gradient.Stop(color: Palette.canvas.opacity(0), location: 1),
			],
			startPoint: .top, endPoint: .bottom
		)
		.padding(.bottom, -Spacing.l)
		.ignoresSafeArea()
		.allowsHitTesting(false)
	}
}
