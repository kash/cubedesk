import Observation
import SwiftUI

@MainActor
@Observable
final class AccountSheetFlow {
	private(set) var step: AccountStep
	private(set) var result: AccountResult?
	private(set) var isBusy = false
	private let account: any WelcomeAccountActions

	init(account: any WelcomeAccountActions, step: AccountStep) {
		self.account = account
		self.step = step
	}

	var canGoBack: Bool {
		switch step {
		case .resetEmail, .resetCode, .resetPassword: true
		default: false
		}
	}

	func openStep(_ step: AccountStep) {
		withAnimation(Motion.smooth) { self.step = step }
	}

	func goBack() {
		openStep(step == .resetEmail ? .logIn : .resetEmail)
	}

	func attempt(_ action: (any WelcomeAccountActions) async throws -> Void) async -> WelcomeAccountError? {
		isBusy = true
		defer { isBusy = false }
		do {
			try await action(account)
			return nil
		} catch {
			Haptics.shared.fail()
			return error as? WelcomeAccountError ?? WelcomeAccountError(error.localizedDescription)
		}
	}

	func finish(_ kind: AccountResult) {
		Haptics.shared.succeed()
		result = kind
	}
}
