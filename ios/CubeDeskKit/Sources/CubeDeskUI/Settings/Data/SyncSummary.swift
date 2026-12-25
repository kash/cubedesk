import CubeDeskCore
import CubeDeskData
import Foundation

struct SyncSummary: Equatable {
	let title: String
	var detail: String?
	var isWorking = false

	@MainActor
	init(_ sync: SyncEngine, now: Date = .now) {
		let waiting = max(0, sync.pendingChanges - sync.failedChanges)
		let waitingText = waiting == 0 ? nil : "\(Self.changes(waiting)) waiting to sync."
		switch sync.status {
		case .localOnly:
			title = "Saved on this phone"
		case .syncing:
			title = "Syncing"
			detail = waitingText
			isWorking = true
		case .downloading:
			title = "Downloading your solves"
			isWorking = true
		case .idle where sync.failedChanges > 0:
			title = "\(Self.changes(sync.failedChanges)) couldn't sync"
			detail = "Safe on this phone. We'll try again next time you open the app."
		case .idle:
			title = waiting == 0 ? "Up to date" : "\(Self.changes(waiting)) waiting to sync"
			detail = sync.lastSyncedAt.map { "Synced \(DateText.relative($0, to: max($0, now)))" }
		case .offline:
			title = "Offline"
			detail = waiting == 0
				? "Changes will sync when you're back online."
				: "\(Self.changes(waiting)) waiting to sync, safe on this phone."
		case .loginExpired:
			title = "Log in to keep syncing"
			detail = waitingText
		case .banned:
			title = "This account is banned"
		case .failed(let message):
			title = "Couldn't sync"
			detail = message
		}
	}

	static func changes(_ count: Int) -> String {
		"\(CountText.number(count)) \(count == 1 ? "change" : "changes")"
	}
}
