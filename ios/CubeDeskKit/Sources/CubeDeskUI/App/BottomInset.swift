import SwiftUI

struct BottomInset: UIViewControllerRepresentable {
	let height: CGFloat

	func makeUIViewController(context: Context) -> BottomInsetController {
		BottomInsetController()
	}

	func updateUIViewController(_ controller: BottomInsetController, context: Context) {
		controller.height = height
	}
}

final class BottomInsetController: UIViewController {
	var height: CGFloat = 0 {
		didSet { apply() }
	}

	override func loadView() {
		view = UIView()
		view.isUserInteractionEnabled = false
		view.backgroundColor = .clear
	}

	override func didMove(toParent parent: UIViewController?) {
		super.didMove(toParent: parent)
		apply()
	}

	private func apply() {
		guard let parent, parent.additionalSafeAreaInsets.bottom != height else { return }
		parent.additionalSafeAreaInsets.bottom = height
	}
}
