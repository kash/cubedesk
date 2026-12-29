import SwiftUI

extension View {
	func moduleValue(action: @escaping () -> Void) -> some View {
		overlay {
			GeometryReader { frame in
				Color.clear
					.contentShape(.rect)
					.onTapGesture(coordinateSpace: .local) { point in
						if CGRect(origin: .zero, size: frame.size).contains(point) { action() }
					}
					.accessibilityHidden(true)
			}
		}
		.accessibilityAddTraits(.isButton)
		.accessibilityAction { action() }
	}
}
