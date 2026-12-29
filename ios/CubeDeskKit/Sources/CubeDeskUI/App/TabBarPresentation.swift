import SwiftUI

struct TabBarPresentation: UIViewRepresentable {
	let isVisible: Bool
	let bottomInset: CGFloat
	@Environment(AppModel.self) private var model

	func makeUIView(context: Context) -> TabBarPresentationView {
		TabBarPresentationView()
	}

	func updateUIView(_ view: TabBarPresentationView, context: Context) {
		view.update(isVisible: isVisible, bottomInset: bottomInset, faded: model.fadesTabBar, ignoresTaps: model.ignoresTaps)
	}
}

final class TabBarPresentationView: UIView {
	private weak var tabs: UITabBarController?
	private var isVisible = false
	private var bottomInset: CGFloat = 0
	private var faded = false
	private var ignoresTaps = false

	override func didMoveToWindow() {
		super.didMoveToWindow()
		tabs = nil
		if window != nil { Task { apply(animated: false) } }
	}

	func update(isVisible: Bool, bottomInset: CGFloat, faded: Bool, ignoresTaps: Bool) {
		self.isVisible = isVisible
		self.bottomInset = bottomInset
		self.faded = faded
		self.ignoresTaps = ignoresTaps
		apply(animated: true)
	}

	private func apply(animated: Bool) {
		if tabs == nil { tabs = window?.rootViewController.flatMap(Self.tabs) }
		guard let tabs else { return }
		if tabs.additionalSafeAreaInsets.bottom != bottomInset {
			tabs.additionalSafeAreaInsets.bottom = bottomInset
		}
		tabs.view.accessibilityElementsHidden = !isVisible
		let bar = tabs.tabBar
		bar.isUserInteractionEnabled = isVisible && !faded && !ignoresTaps
		bar.accessibilityElementsHidden = faded
		let alpha: CGFloat = faded ? 0 : 1
		guard bar.alpha != alpha else { return }
		UIView.animate(
			withDuration: animated ? (faded ? 0.16 : 0.35) : 0,
			delay: 0, options: [.beginFromCurrentState, .allowUserInteraction, .curveEaseOut]
		) { bar.alpha = alpha }
	}

	private static func tabs(in controller: UIViewController) -> UITabBarController? {
		controller as? UITabBarController ?? controller.children.lazy.compactMap(tabs).first
	}
}
