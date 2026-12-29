import Observation
import SwiftUI

@MainActor
@Observable
final class AccountRequest {
	private(set) var isBusy = false
	private(set) var isDone = false
	private(set) var error: WelcomeAccountError?

	func run(_ action: @escaping @MainActor () async throws -> Void, then succeed: @escaping @MainActor () -> Void) {
		if isBusy { return }
		isBusy = true
		error = nil
		Task {
			do {
				try await action()
				Haptics.shared.succeed()
				isDone = true
				try? await Task.sleep(for: .seconds(0.9))
				isBusy = false
				succeed()
			} catch {
				isBusy = false
				reject(error as? WelcomeAccountError ?? WelcomeAccount.describe(error))
			}
		}
	}

	func reject(_ error: WelcomeAccountError) {
		self.error = error
		Haptics.shared.fail()
		AccessibilityNotification.Announcement(error.message).post()
	}

	func clear() {
		error = nil
	}
}
