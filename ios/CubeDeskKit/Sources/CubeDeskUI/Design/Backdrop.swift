import SwiftUI

public struct Backdrop: View {
	public init() {}

	public var body: some View {
		Palette.canvas
			.ignoresSafeArea()
			.allowsHitTesting(false)
			.accessibilityHidden(true)
	}
}
