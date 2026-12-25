import SwiftUI

public struct Backdrop: View {
	private let isLit: Bool

	public init(isLit: Bool = true) {
		self.isLit = isLit
	}

	public var body: some View {
		GeometryReader { proxy in
			ZStack {
				Color.black
				Rectangle()
					.fill(Palette.canvas)
					.overlay {
						RadialGradient(
							stops: Self.falloff, center: UnitPoint(x: 0.5, y: -0.06),
							startRadius: 0, endRadius: max(proxy.size.width * 1.1, proxy.size.height * 0.72)
						)
					}
					.opacity(isLit ? 1 : 0)
			}
		}
		.ignoresSafeArea()
		.allowsHitTesting(false)
		.accessibilityHidden(true)
	}

	private static let falloff: [Gradient.Stop] = (0...12).map { step in
		let distance = Double(step) / 12
		let strength = pow(1 - distance, 1.8)
		return Gradient.Stop(color: Palette.light.opacity(strength), location: distance)
	}
}
