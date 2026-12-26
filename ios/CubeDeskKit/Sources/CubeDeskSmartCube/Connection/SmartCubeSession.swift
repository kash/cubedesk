import CubeDeskPuzzles
import Foundation

actor SmartCubeSession {
	enum Event: Sendable {
		case turns([CubeTurn], at: Date)
		case battery(Int)
		case orientation(SmartCubeOrientation)
	}

	private static let readRetryDelay: Duration = .milliseconds(500)

	nonisolated let events: AsyncStream<Event>
	nonisolated let services: Set<String>
	nonisolated let isTimer: Bool

	private let connection: any BluetoothConnection
	private let eventContinuation: AsyncStream<Event>.Continuation
	private let operations: AsyncStream<GATTOperation>
	private let operationContinuation: AsyncStream<GATTOperation>.Continuation

	private var driver: (any SmartCubeDriver)?
	private var isActive = false
	private(set) var isClosed = false
	private var stateRequest: (id: UUID, continuation: CheckedContinuation<CubeState?, Never>)?
	private var tasks: [Task<Void, Never>] = []

	init(_ connection: any BluetoothConnection) {
		self.connection = connection
		services = connection.table.services
		isTimer = GanTimerProtocol.matches(connection.table)
		(events, eventContinuation) = AsyncStream.makeStream()
		(operations, operationContinuation) = AsyncStream.makeStream()
	}

	func begin(_ driver: any SmartCubeDriver) {
		if tasks.isEmpty {
			tasks = [Task { await receiveUpdates() }, Task { await performOperations() }]
		}
		var driver = driver
		enqueue(driver.start())
		self.driver = driver
	}

	func readState(using driver: any SmartCubeDriver, timeout: Duration) async -> CubeState? {
		guard !isClosed else { return nil }
		begin(driver)
		send(.requestFacelets)

		let id = UUID()
		let timer = Task {
			try await Task.sleep(for: timeout)
			finishStateRequest(id, with: nil)
		}
		defer { timer.cancel() }
		return await withTaskCancellationHandler {
			await withCheckedContinuation { continuation in
				stateRequest = (id, continuation)
				if Task.isCancelled { finishStateRequest(id, with: nil) }
			}
		} onCancel: {
			Task { await self.finishStateRequest(id, with: nil) }
		}
	}

	func activate() {
		isActive = true
		send(.requestBattery)
		guard let interval = driver?.batteryInterval else { return }
		tasks.append(
			Task { [weak self] in
				while (try? await Task.sleep(for: interval)) != nil {
					await self?.send(.requestBattery)
				}
			}
		)
	}

	func send(_ command: SmartCubeCommand) {
		enqueue(driver?.operations(for: command) ?? [])
	}

	func waitUntilClosed() async {
		await tasks.first?.value
	}

	func close() async {
		await connection.close()
		finish()
	}

	private func enqueue(_ newOperations: [GATTOperation]) {
		newOperations.forEach { operationContinuation.yield($0) }
	}

	private func receiveUpdates() async {
		for await update in connection.updates {
			guard
				let output = driver?.receive(
					update.data,
					from: update.characteristic,
					at: update.receivedAt.timeIntervalSince1970
				)
			else { continue }
			enqueue(output.operations)
			publish(output.events, at: update.receivedAt)
			if output.disconnects { await connection.close() }
		}
		finish()
	}

	private func performOperations() async {
		for await operation in operations {
			do {
				try await connection.perform(operation)
			} catch BluetoothError.missingCharacteristic, BluetoothError.disconnected {
				continue
			} catch {
				guard case .read = operation else { continue }
				try? await Task.sleep(for: Self.readRetryDelay)
				enqueue([operation])
			}
		}
	}

	private func publish(_ events: [SmartCubeEvent], at date: Date) {
		var turns: [CubeTurn] = []
		for event in events {
			switch event {
			case .move(_, let turn):
				if isActive { turns.append(turn) }
			case .facelets(_, let state):
				guard let stateRequest else { continue }
				isActive = true
				finishStateRequest(stateRequest.id, with: state)
			case .battery(let level):
				eventContinuation.yield(.battery(level))
			case .gyro(let orientation):
				if isActive { eventContinuation.yield(.orientation(orientation)) }
			}
		}
		if !turns.isEmpty { eventContinuation.yield(.turns(turns, at: date)) }
	}

	private func finishStateRequest(_ id: UUID, with state: CubeState?) {
		guard let stateRequest, stateRequest.id == id else { return }
		self.stateRequest = nil
		stateRequest.continuation.resume(returning: state)
	}

	private func finish() {
		guard !isClosed else { return }
		isClosed = true
		if let stateRequest { finishStateRequest(stateRequest.id, with: nil) }
		eventContinuation.finish()
		operationContinuation.finish()
		tasks.dropFirst().forEach { $0.cancel() }
	}
}
