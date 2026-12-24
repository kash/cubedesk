import Foundation
import Network

#if os(iOS)
	import UIKit
#endif

@MainActor
enum SystemEvents {
	static func forward(to sync: SyncEngine) {
		Task { [weak sync] in
			var wasConnected = true
			for await path in NWPathMonitor() {
				let isConnected = path.status == .satisfied
				if isConnected, !wasConnected { sync?.requestSync() }
				wasConnected = isConnected
			}
		}
		#if os(iOS)
			observe(UIApplication.didBecomeActiveNotification) { [weak sync] in
				sync?.didBecomeActive()
			}
			observe(UIApplication.didEnterBackgroundNotification) { [weak sync] in
				guard let sync else { return }
				var identifier = UIBackgroundTaskIdentifier.invalid
				identifier = UIApplication.shared.beginBackgroundTask {
					UIApplication.shared.endBackgroundTask(identifier)
					identifier = .invalid
				}
				await sync.finishPendingWork()
				if identifier != .invalid { UIApplication.shared.endBackgroundTask(identifier) }
			}
		#endif
	}

	#if os(iOS)
		private static func observe(_ name: Notification.Name, _ action: @escaping @MainActor () async -> Void) {
			Task {
				for await _ in NotificationCenter.default.notifications(named: name).map({ _ in () }) {
					await action()
				}
			}
		}
	#endif
}
