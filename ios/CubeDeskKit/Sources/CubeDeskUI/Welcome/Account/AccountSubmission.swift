import Observation
import SwiftUI

@MainActor
@Observable
final class AccountSubmission {
	private(set) var isBusy = false
	private(set) var error: WelcomeAccountError?

	func run(
		with director: AccountSheetFlow,
		_ action: @escaping (any WelcomeAccountActions) async throws -> Void,
		then succeed: @escaping @MainActor () -> Void
	) {
		guard !isBusy else { return }
		isBusy = true
		error = nil
		Task {
			let failure = await director.attempt(action)
			isBusy = false
			if let failure {
				error = failure
				AccessibilityNotification.Announcement(failure.message).post()
			} else {
				succeed()
			}
		}
	}

	func reject(_ message: String, field: WelcomeAccountError.Field) {
		error = WelcomeAccountError(message, field: field)
		AccessibilityNotification.Announcement(message).post()
	}

	func clear() {
		error = nil
	}
}
