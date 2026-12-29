@MainActor
final class PendingResponse<Value: Sendable> {
	private var continuation: CheckedContinuation<Value?, Never>?

	func wait() async -> Value? {
		await withTaskCancellationHandler {
			await withCheckedContinuation { continuation in
				self.continuation = continuation
				if Task.isCancelled { resolve(nil) }
			}
		} onCancel: {
			Task { await self.resolve(nil) }
		}
	}

	func resolve(_ value: Value?) {
		continuation?.resume(returning: value)
		continuation = nil
	}
}
