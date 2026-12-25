import SwiftUI

struct TabBarFader: UIViewRepresentable {
	let isHidden: Bool

	func makeUIView(context: Context) -> TabBarFaderView {
		TabBarFaderView()
	}

	func updateUIView(_ view: TabBarFaderView, context: Context) {
		view.hidesTabBar = isHidden
	}
}

final class TabBarFaderView: UIView {
	private weak var tabBar: UITabBar?

	var hidesTabBar = false {
		didSet { apply(animated: true) }
	}

	override func didMoveToWindow() {
		super.didMoveToWindow()
		tabBar = window?.rootViewController.flatMap(Self.tabBar)
		apply(animated: false)
	}

	private func apply(animated: Bool) {
		guard let tabBar else { return }
		let alpha: CGFloat = hidesTabBar ? 0 : 1
		if tabBar.alpha == alpha { return }
		guard animated else {
			tabBar.alpha = alpha
			return
		}
		UIView.animate(
			withDuration: hidesTabBar ? 0.16 : 0.5, delay: 0, options: [.beginFromCurrentState, .allowUserInteraction]
		) { tabBar.alpha = alpha }
	}

	private static func tabBar(in controller: UIViewController) -> UITabBar? {
		if let tabs = controller as? UITabBarController { return tabs.tabBar }
		return controller.children.lazy.compactMap(tabBar).first
	}
}
