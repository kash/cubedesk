import CubeDeskCore
import CubeDeskData
import Foundation

struct SyncSummary: Equatable {
	let title: String
	var detail: String?
	var isWorking = false
	var needsAttention = false

	var line: String { title == Self.upToDate ? detail ?? title : title }

	private static let upToDate = "Up to date"

	@MainActor
	init(_ sync: SyncEngine, now: Date = .now) {
		let waiting = max(0, sync.pendingChanges - sync.failedChanges)
		let waitingText = waiting == 0 ? nil : "\(Self.changes(waiting)) waiting to sync."
		switch sync.status {
		case .localOnly:
			title = "Saved on this iPhone"
		case .syncing:
			title = "Syncing"
			detail = waitingText
			isWorking = true
		case .downloading:
			title = "Downloading your solves"
			isWorking = true
		case .idle where sync.failedChanges > 0:
			title = "\(Self.changes(sync.failedChanges)) couldn't sync"
			detail = "Safe on this iPhone. We'll keep trying."
			needsAttention = true
		case .idle:
			title = waiting == 0 ? Self.upToDate : "\(Self.changes(waiting)) waiting to sync"
			detail = sync.lastSyncedAt.map { "Synced \(DateText.relative($0, to: max($0, now)))" }
		case .offline:
			title = "Offline"
			detail = waiting == 0
				? "Changes will sync when you're back online."
				: "\(Self.changes(waiting)) waiting to sync, safe on this iPhone."
		case .loginExpired:
			title = "Logged out"
			detail = waitingText
			needsAttention = true
		case .banned:
			title = "This account is banned"
			needsAttention = true
		case .failed(let message):
			title = "Couldn't sync"
			detail = message
			needsAttention = true
		}
	}

	static func changes(_ count: Int) -> String {
		"\(CountText.number(count)) \(count == 1 ? "change" : "changes")"
	}
}
