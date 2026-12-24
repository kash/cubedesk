@MainActor
final class ConnectionLoop {
	private static let maximumReconnectFailures = 3
	private static let reconnectDelay: Duration = .seconds(2)

	private var task: Task<Void, Never>?

	func start(
		waitsForDevice: Bool,
		connect: @escaping (_ waitsForDevice: Bool) async throws -> () async -> Void,
		dropped: @escaping () -> Bool,
		failed: @escaping (any Error) -> Void
	) {
		let previous = task
		previous?.cancel()
		task = Task {
			await previous?.value
			var waitsForDevice = waitsForDevice
			var failures = 0
			while !Task.isCancelled {
				do {
					let listen = try await connect(waitsForDevice)
					failures = 0
					await listen()
					guard !Task.isCancelled, dropped() else { return }
					waitsForDevice = true
				} catch {
					guard !Task.isCancelled else { return }
					failures += 1
					guard waitsForDevice, failures < Self.maximumReconnectFailures else {
						failed(error)
						return
					}
					try? await Task.sleep(for: Self.reconnectDelay)
				}
			}
		}
	}

	func stop() {
		task?.cancel()
	}
}
