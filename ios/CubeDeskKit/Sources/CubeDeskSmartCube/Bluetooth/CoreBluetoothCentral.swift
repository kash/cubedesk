import CoreBluetooth

actor CoreBluetoothCentral: BluetoothCentral {
	static let shared = CoreBluetoothCentral()

	private static let closeTimeout: Duration = .seconds(2)
	private static let unacknowledgedWriteDelay: Duration = .milliseconds(50)
	private static let advertisementBuffer = 256

	private let queue = DispatchSerialQueue(label: "io.cubedesk.bluetooth", qos: .userInteractive)
	private var delegate: CoreBluetoothDelegate?
	private var manager: CBCentralManager?
	private var peripherals: [UUID: CBPeripheral] = [:]
	private var links: [UUID: CoreBluetoothLink] = [:]
	private var scans: [UUID: AsyncStream<BluetoothAdvertisement>.Continuation] = [:]
	private var observers: [UUID: AsyncStream<BluetoothAvailability>.Continuation] = [:]

	nonisolated var unownedExecutor: UnownedSerialExecutor { queue.asUnownedSerialExecutor() }

	nonisolated var isAuthorized: Bool { CBCentralManager.authorization == .allowedAlways }

	nonisolated var isDenied: Bool {
		[.denied, .restricted].contains(CBCentralManager.authorization)
	}

	func availabilityUpdates() -> AsyncStream<BluetoothAvailability> {
		startManager()
		let id = UUID()
		let (stream, continuation) = AsyncStream<BluetoothAvailability>.makeStream()
		continuation.onTermination = { _ in Task { await self.removeObserver(id) } }
		observers[id] = continuation
		continuation.yield(availability)
		return stream
	}

	func advertisements() -> AsyncStream<BluetoothAdvertisement> {
		startManager()
		let id = UUID()
		let (stream, continuation) = AsyncStream<BluetoothAdvertisement>.makeStream(
			bufferingPolicy: .bufferingNewest(Self.advertisementBuffer)
		)
		continuation.onTermination = { _ in Task { await self.removeScan(id) } }
		scans[id] = continuation
		updateScanning()
		return stream
	}

	func connect(to id: UUID) async throws -> any BluetoothConnection {
		let manager = startManager()
		try await waitUntilReady()
		guard
			let peripheral = peripherals[id] ?? manager.retrievePeripherals(withIdentifiers: [id]).first
		else { throw BluetoothError.deviceNotFound }
		if let existing = links[id] { await close(existing.id) }
		try Task.checkCancellation()

		let link = CoreBluetoothLink(peripheral: peripheral)
		peripherals[id] = peripheral
		links[id] = link
		peripheral.delegate = delegate
		let linkID = link.id
		try await withTaskCancellationHandler {
			try await withCheckedThrowingContinuation { continuation in
				link.opening = continuation
				manager.connect(peripheral)
			}
		} onCancel: {
			Task { await self.close(linkID) }
		}
		return CoreBluetoothConnection(
			link: linkID, table: link.table, updates: link.updates, central: self
		)
	}

	func perform(_ operation: GATTOperation, on id: CoreBluetoothLink.ID) async throws {
		guard let link = link(id) else { throw BluetoothError.disconnected }
		guard let characteristic = link.characteristics[operation.characteristic] else {
			throw BluetoothError.missingCharacteristic
		}

		switch operation {
		case .subscribe:
			guard !characteristic.isNotifying else { return }
			try await start(operation, on: link) { $0.setNotifyValue(true, for: characteristic) }
		case .read:
			try await start(operation, on: link) { $0.readValue(for: characteristic) }
		case .write(_, let data) where characteristic.properties.contains(.write):
			try await start(operation, on: link) {
				$0.writeValue(Data(data), for: characteristic, type: .withResponse)
			}
		case .write(_, let data):
			if !link.peripheral.canSendWriteWithoutResponse {
				try await Task.sleep(for: Self.unacknowledgedWriteDelay)
			}
			link.peripheral.writeValue(Data(data), for: characteristic, type: .withoutResponse)
		}
	}

	func close(_ id: CoreBluetoothLink.ID) async {
		guard let link = link(id) else { return }
		let wasConnected = link.peripheral.state == .connected
		manager?.cancelPeripheralConnection(link.peripheral)
		guard wasConnected else {
			remove(link)
			return
		}
		Task {
			try? await Task.sleep(for: Self.closeTimeout)
			if let link = self.link(id) { remove(link) }
		}
		await withCheckedContinuation { link.closing.append($0) }
	}

	private func start(
		_ operation: GATTOperation,
		on link: CoreBluetoothLink,
		_ perform: (CBPeripheral) -> Void
	) async throws {
		try await withCheckedThrowingContinuation { continuation in
			link.operation = (operation, continuation)
			perform(link.peripheral)
		}
	}

	private var availability: BluetoothAvailability {
		switch manager?.state {
		case .poweredOn: .ready
		case .poweredOff: .poweredOff
		case .unauthorized: CBCentralManager.authorization == .notDetermined ? .unknown : .unauthorized
		case .unsupported: .unsupported
		default: .unknown
		}
	}

	private func waitUntilReady() async throws {
		for await availability in availabilityUpdates() where availability != .unknown {
			guard availability == .ready else { throw BluetoothError.unavailable }
			return
		}
		throw CancellationError()
	}

	@discardableResult
	private func startManager() -> CBCentralManager {
		if let manager { return manager }
		let delegate = CoreBluetoothDelegate(owner: self)
		let manager = CBCentralManager(
			delegate: delegate, queue: queue, options: [CBCentralManagerOptionShowPowerAlertKey: false]
		)
		self.delegate = delegate
		self.manager = manager
		return manager
	}

	private func updateScanning() {
		guard let manager, manager.state == .poweredOn else { return }
		if scans.isEmpty {
			manager.stopScan()
		} else if !manager.isScanning {
			manager.scanForPeripherals(
				withServices: nil, options: [CBCentralManagerScanOptionAllowDuplicatesKey: true]
			)
		}
	}

	private func removeScan(_ id: UUID) {
		scans[id] = nil
		updateScanning()
	}

	private func removeObserver(_ id: UUID) {
		observers[id] = nil
	}

	private func link(_ id: CoreBluetoothLink.ID) -> CoreBluetoothLink? {
		links[id.peripheral].flatMap { $0.id == id ? $0 : nil }
	}

	private func remove(_ link: CoreBluetoothLink) {
		links[link.id.peripheral] = nil
		link.finish()
	}
}

extension CoreBluetoothCentral {
	func stateChanged() {
		observers.values.forEach { $0.yield(availability) }
		if availability == .ready {
			updateScanning()
		} else {
			links.values.forEach { remove($0) }
			peripherals = [:]
		}
	}

	func discovered(_ peripheral: CBPeripheral, advertisement: BluetoothAdvertisement) {
		peripherals[advertisement.id] = peripheral
		scans.values.forEach { $0.yield(advertisement) }
	}

	func disconnected(_ id: UUID) {
		guard let link = links[id], link.peripheral.state != .connecting else { return }
		remove(link)
	}

	func discoveredServices(_ id: UUID) {
		guard let link = links[id] else { return }
		let services = link.peripheral.services ?? []
		link.undiscoveredServices = services.count
		services.forEach { link.peripheral.discoverCharacteristics(nil, for: $0) }
		if services.isEmpty { finishOpening(link) }
	}

	func discoveredCharacteristics(of service: CBService, on id: UUID) {
		guard let link = links[id] else { return }
		for characteristic in service.characteristics ?? [] {
			link.characteristics[
				GATTCharacteristic(service: service.uuid.fullID, id: characteristic.uuid.fullID)
			] = characteristic
		}
		link.undiscoveredServices -= 1
		if link.undiscoveredServices == 0 { finishOpening(link) }
	}

	func received(_ update: BluetoothUpdate?, on id: UUID) {
		if let update { links[id]?.updateContinuation.yield(update) }
	}

	func finished(_ operation: GATTOperation, on id: UUID, error: (any Error)?) {
		links[id]?.finishOperation(operation, error: error)
	}

	private func finishOpening(_ link: CoreBluetoothLink) {
		link.opening?.resume()
		link.opening = nil
	}
}
