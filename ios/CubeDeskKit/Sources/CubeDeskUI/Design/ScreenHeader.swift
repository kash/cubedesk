import SwiftUI

public struct ScreenHeader<Trailing: View>: View {
	private let title: String
	private let subtitle: String?
	private let titleHint: String?
	private let onTitle: (() -> Void)?
	private let onSubtitle: (() -> Void)?
	private let trailing: Trailing

	public init(
		_ title: String, subtitle: String? = nil, titleHint: String? = nil,
		onTitle: (() -> Void)? = nil, onSubtitle: (() -> Void)? = nil,
		@ViewBuilder trailing: () -> Trailing = { EmptyView() }
	) {
		self.title = title
		self.subtitle = subtitle
		self.titleHint = titleHint
		self.onTitle = onTitle
		self.onSubtitle = onSubtitle
		self.trailing = trailing()
	}

	public var body: some View {
		HStack(alignment: .top, spacing: Spacing.s) {
			VStack(alignment: .leading, spacing: 0) {
				line(action: onTitle, reach: EdgeInsets(top: 12, leading: 12, bottom: 0, trailing: 12)) {
					HStack(spacing: 7) {
						Text(title)
							.font(.system(size: 28, weight: .semibold))
							.tracking(-0.5)
							.foregroundStyle(Palette.text)
							.contentTransition(.opacity)
						if onTitle != nil {
							Image(systemName: "chevron.down")
								.font(.system(size: 13, weight: .medium))
								.foregroundStyle(Palette.tertiaryText)
								.padding(.top, 3)
						}
					}
				}
				.accessibilityAddTraits(.isHeader)
				.accessibilityHint(titleHint ?? "")
				if let subtitle {
					line(action: onSubtitle, reach: EdgeInsets(top: 0, leading: 12, bottom: 14, trailing: 24)) {
						Text(subtitle)
							.font(.system(size: 15, weight: .regular))
							.foregroundStyle(Palette.secondaryText)
							.contentTransition(.numericText())
					}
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

	@ViewBuilder
	private func line(action: (() -> Void)?, reach: EdgeInsets, @ViewBuilder label: () -> some View) -> some View {
		if let action {
			Button(action: action) { label().contentShape(HitArea(reach: reach)) }
				.buttonStyle(PressFadeStyle())
		} else {
			label()
		}
	}
}

private struct HitArea: Shape {
	let reach: EdgeInsets

	func path(in rect: CGRect) -> Path {
		Path(CGRect(
			x: rect.minX - reach.leading, y: rect.minY - reach.top,
			width: rect.width + reach.leading + reach.trailing, height: rect.height + reach.top + reach.bottom
		))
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
