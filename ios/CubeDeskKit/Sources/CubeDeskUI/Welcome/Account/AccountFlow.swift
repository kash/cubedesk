@MainActor
protocol AccountFlow: AnyObject {
	func openStep(_ step: AccountStep)
	func waitForPanel() async -> Bool
	func lookAtField(_ index: Int)
	func attempt(_ action: (any WelcomeAccountActions) async throws -> Void) async -> WelcomeAccountError?
	func finish(_ kind: WelcomeResult.Account)
}

extension WelcomeDirector: AccountFlow {}
