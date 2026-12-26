import Foundation
import Observation

@MainActor
@Observable
public final class SmartTimerManager {
	public enum Phase: Equatable, Sendable {
		case disconnected, reconnecting, connecting, connected
	}

	public enum Activity: Equatable, Sendable {
		case idle, handsOn, ready, running, stopped
	}

	private static let connectTimeout: Duration = .seconds(15)

	public private(set) var phase = Phase.disconnected
	public private(set) var activity = Activity.idle
	public private(set) var timerName: String?
	public private(set) var error: SmartDeviceError?

	@ObservationIgnored public var onEvent: ((SmartTimerEvent, Date) -> Void)?

	public var discoveredTimers: [DiscoveredDevice] { scanner.devices }
	public var isScanning: Bool { scanner.isScanning }
	public var bluetoothAvailability: BluetoothAvailability { scanner.availability }

	private let scanner: DeviceScanner
	@ObservationIgnored private let store: SmartDeviceStore
	@ObservationIgnored private let loop = ConnectionLoop()

	public convenience init() {
		self.init(central: CoreBluetoothCentral.shared, defaults: .standard)
	}

	init(central: any BluetoothCentral, defaults: UserDefaults) {
		store = SmartDeviceStore(defaults: defaults)
		scanner = DeviceScanner(central: central) { name in
			GanTimerProtocol.namePrefixes.contains(where: name.hasPrefix) ? "GAN" : nil
		}
	}

	public func startScanning() {
		error = nil
		scanner.start()
	}

	public func stopScanning() {
		scanner.stop()
	}

	public func connect(to device: DiscoveredDevice) {
		scanner.stop()
		start(SmartDeviceStore.Device(id: device.id, name: device.name), waitsForDevice: false)
	}

	public func reconnectToLastTimer() {
		guard
			phase == .disconnected, scanner.central.isAuthorized, let device = store.lastDevice(.timer)
		else { return }
		start(device, waitsForDevice: true)
	}

	public func disconnect(forget: Bool = true) {
		if forget { store.setLastDevice(nil, kind: .timer) }
		loop.stop()
		clear(phase: .disconnected)
	}

	private func start(_ device: SmartDeviceStore.Device, waitsForDevice: Bool) {
		error = nil
		clear(phase: waitsForDevice ? .reconnecting : .connecting)
		scanner.observeAvailability()
		loop.start(
			waitsForDevice: waitsForDevice,
			connect: { [weak self] waitsForDevice in
				guard let self else { throw CancellationError() }
				let connection = try await open(device, waitsForDevice: waitsForDevice)
				if !Task.isCancelled { connected(device) }
				return { [weak self] in
					for await update in connection.updates where update.characteristic == GanTimerProtocol.state {
						guard !Task.isCancelled else { break }
						if let event = GanTimerProtocol.parse(update.data) {
							self?.handle(event, at: update.receivedAt)
						}
					}
					await connection.close()
				}
			},
			dropped: { [weak self] in
				guard let self else { return false }
				clear(phase: .reconnecting)
				onEvent?(.disconnected, .now)
				return true
			},
			failed: { [weak self] error in
				guard let self else { return }
				clear(phase: .disconnected)
				guard !waitsForDevice else { return }
				self.error = switch error {
				case let error as SmartDeviceError: error
				case BluetoothError.unavailable: .bluetoothUnavailable
				default: .timerConnectionFailed
				}
			}
		)
	}

	private func open(
		_ device: SmartDeviceStore.Device,
		waitsForDevice: Bool
	) async throws -> any BluetoothConnection {
		if waitsForDevice {
			phase = .reconnecting
			try await scanner.waitUntilReady()
		}
		let connection = waitsForDevice
			? try await scanner.central.connect(to: device.id)
			: try await scanner.central.connect(to: device.id, timeout: Self.connectTimeout)
		do {
			try Task.checkCancellation()
			phase = .connecting
			guard GanTimerProtocol.matches(connection.table) else { throw mismatch(device, connection.table) }
			try await connection.perform(.subscribe(GanTimerProtocol.state))
			return connection
		} catch {
			await connection.close()
			throw error
		}
	}

	private func mismatch(_ device: SmartDeviceStore.Device, _ table: GATTTable) -> SmartDeviceError {
		let family = SmartCubeFamily(name: device.name)
		let resolution = family.flatMap {
			SmartCubeDriverResolution(family: $0, name: device.name, services: table.services)
		}
		return resolution == nil ? .notATimer : .cubeInsteadOfTimer
	}

	private func connected(_ device: SmartDeviceStore.Device) {
		phase = .connected
		timerName = device.name
		store.setLastDevice(device, kind: .timer)
	}

	private func clear(phase: Phase) {
		self.phase = phase
		activity = .idle
		timerName = nil
	}

	private func handle(_ event: SmartTimerEvent, at date: Date) {
		switch event {
		case .handsOn: if activity != .running { activity = .handsOn }
		case .handsOff: if activity != .running { activity = .idle }
		case .ready: if activity != .running { activity = .ready }
		case .running: activity = .running
		case .stopped: activity = .stopped
		case .reset, .disconnected: activity = .idle
		}
		onEvent?(event, date)
	}
}
