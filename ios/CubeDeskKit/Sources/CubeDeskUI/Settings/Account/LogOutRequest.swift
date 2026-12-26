import CubeDeskData
import Observation

@MainActor
@Observable
final class LogOutRequest {
	private(set) var isBusy = false
	private(set) var unsent = 0
	private(set) var error: String?
	var isAsking = false

	var title: String {
		if error != nil { return "Couldn't log out" }
		return unsent == 0 ? "Log out?" : "\(SyncSummary.changes(unsent)) not synced yet"
	}

	var message: String {
		if let error { return error }
		return unsent == 0
			? "Your solves stay safe in your account. They'll be back when you log in."
			: "If you log out now, \(unsent == 1 ? "it" : "they") will be lost. Connect to the internet and wait a moment to keep \(unsent == 1 ? "it" : "them")."
	}

	func prepare(_ sync: SyncEngine) {
		if isBusy { return }
		isBusy = true
		error = nil
		Task {
			await sendChanges(sync)
			unsent = sync.pendingChanges
			isBusy = false
			isAsking = true
		}
	}

	func confirm(_ account: AccountStore) {
		isBusy = true
		Task {
			do {
				try await account.logOut()
			} catch {
				self.error = error.localizedDescription
				isAsking = true
			}
			isBusy = false
		}
	}

	private func sendChanges(_ sync: SyncEngine) async {
		if sync.pendingChanges == 0 { return }
		sync.requestSync()
		for _ in 0..<40 {
			try? await Task.sleep(for: .milliseconds(100))
			let isSending = sync.status == .syncing || sync.status == .downloading || sync.status == .idle
			if sync.pendingChanges == 0 || !isSending { return }
		}
	}
}
