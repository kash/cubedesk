import CubeDeskCore
import CubeDeskData
import SwiftUI

struct GuestImportPrompt: ViewModifier {
	let account: AccountStore
	@State private var isPresented = false
	@State private var title = ""
	@State private var username = ""
	@State private var decision: CheckedContinuation<Bool, Never>?

	func body(content: Content) -> some View {
		content
			.onAppear { account.confirmGuestImport = ask }
			.onDisappear {
				account.confirmGuestImport = nil
				answer(false)
			}
			.alert(title, isPresented: $isPresented) {
				Button("Import") { answer(true) }
				Button("Keep separate", role: .cancel) { answer(false) }
			} message: {
				Text("Import to sync with \(username). If you keep guest solves separate, they’ll stay on this iPhone and reappear when you log out.")
			}
	}

	private func ask(_ destination: Account, count: Int) async -> Bool {
		await withCheckedContinuation { continuation in
			title = "Import \(CountText.solves(count)) from this iPhone?"
			username = destination.username.isEmpty ? destination.email : destination.username
			decision = continuation
			isPresented = true
		}
	}

	private func answer(_ shouldImport: Bool) {
		decision?.resume(returning: shouldImport)
		decision = nil
	}
}
