#if os(iOS)
import UIKit
#endif

@MainActor
enum Keyboard {
	static func dismiss() {
		#if os(iOS)
		UIApplication.shared.sendAction(#selector(UIResponder.resignFirstResponder), to: nil, from: nil, for: nil)
		#endif
	}
}
