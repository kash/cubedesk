import SwiftUI

struct TabsAccessibility: UIViewRepresentable {
	let isHidden: Bool

	func makeUIView(context: Context) -> TabsAccessibilityView {
		TabsAccessibilityView()
	}

	func updateUIView(_ view: TabsAccessibilityView, context: Context) {
		view.hidesTabs = isHidden
	}
}

final class TabsAccessibilityView: UIView {
	var hidesTabs = false {
		didSet { apply() }
	}

	override func didMoveToWindow() {
		super.didMoveToWindow()
		apply()
	}

	private func apply() {
		Task {
			guard let root = window?.rootViewController else { return }
			Self.tabs(in: root)?.view.accessibilityElementsHidden = hidesTabs
		}
	}

	private static func tabs(in controller: UIViewController) -> UITabBarController? {
		controller as? UITabBarController ?? controller.children.lazy.compactMap(tabs).first
	}
}
