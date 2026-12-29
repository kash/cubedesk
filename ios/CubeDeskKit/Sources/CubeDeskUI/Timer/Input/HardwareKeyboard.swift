import GameController
import SwiftUI

struct HardwareKeyboardReader: ViewModifier {
	@Binding var isConnected: Bool

	func body(content: Content) -> some View {
		content
			.onAppear { isConnected = GCKeyboard.coalesced != nil }
			.onReceive(NotificationCenter.default.publisher(for: .GCKeyboardDidConnect)) { _ in isConnected = true }
			.onReceive(NotificationCenter.default.publisher(for: .GCKeyboardDidDisconnect)) { _ in
				isConnected = GCKeyboard.coalesced != nil
			}
	}
}
