import Foundation
import Network
import UIKit

@MainActor
enum SystemEvents {
	static func forward(to environment: AppEnvironment) {
		let sync = environment.sync
		if UIApplication.shared.applicationState == .active { sync.didBecomeActive() }
		Task { [weak sync] in
			var wasConnected = true
			for await path in NWPathMonitor() {
				let isConnected = path.status == .satisfied
				if isConnected, !wasConnected { sync?.requestSync() }
				wasConnected = isConnected
			}
		}
		observe(UIApplication.didBecomeActiveNotification) { [weak sync] in
			sync?.didBecomeActive()
		}
		observe(UIApplication.willResignActiveNotification) { [weak sync] in
			sync?.willResignActive()
		}
		observe(UIApplication.didEnterBackgroundNotification) { [weak environment] in
			guard let environment else { return }
			var identifier = UIBackgroundTaskIdentifier.invalid
			identifier = UIApplication.shared.beginBackgroundTask {
				UIApplication.shared.endBackgroundTask(identifier)
				identifier = .invalid
			}
			if environment.account.isGuest {
				await environment.library.store?.flush()
			} else {
				await environment.sync.finishPendingWork()
			}
			if identifier != .invalid { UIApplication.shared.endBackgroundTask(identifier) }
		}
	}

	private static func observe(_ name: Notification.Name, _ action: @escaping @MainActor () async -> Void) {
		Task {
			for await _ in NotificationCenter.default.notifications(named: name).map({ _ in () }) {
				await action()
			}
		}
	}
}
