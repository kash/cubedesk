import Foundation
import Observation

@MainActor
@Observable
final class DeviceScanner {
	private static let minimumSignalChange = 4
	private static let unavailableSignal = 127

	private(set) var devices: [DiscoveredDevice] = []
	private(set) var isScanning = false
	private var reported: BluetoothAvailability?

	@ObservationIgnored let central: any BluetoothCentral
	@ObservationIgnored private lazy var initial: BluetoothAvailability = central.isDenied ? .unauthorized : .unknown
	@ObservationIgnored private let brand: (String) -> String?
	@ObservationIgnored private var manufacturerData: [UUID: [UInt8]] = [:]
	@ObservationIgnored private var scan: Task<Void, Never>?
	@ObservationIgnored private var availabilityTask: Task<Void, Never>?

	init(central: any BluetoothCentral, brand: @escaping (String) -> String?) {
		self.central = central
		self.brand = brand
	}

	var availability: BluetoothAvailability { reported ?? initial }

	func start() {
		guard scan == nil else { return }
		observeAvailability()
		devices = []
		isScanning = true
		scan = Task { [weak self, central] in
			for await advertisement in await central.advertisements() {
				self?.receive(advertisement)
			}
		}
	}

	func stop() {
		scan?.cancel()
		scan = nil
		isScanning = false
	}

	func observeAvailability() {
		guard availabilityTask == nil else { return }
		availabilityTask = Task { [weak self, central] in
			for await availability in await central.availabilityUpdates() {
				self?.reported = availability
			}
		}
	}

	func waitUntilReady() async throws {
		for await availability in await central.availabilityUpdates() where availability == .ready {
			return
		}
		throw CancellationError()
	}

	func lastManufacturerData(for id: UUID) -> [UInt8]? {
		manufacturerData[id]
	}

	func waitForManufacturerData<Value: Sendable>(
		from id: UUID,
		timeout: Duration,
		transform: @escaping @Sendable ([UInt8]) -> Value?
	) async -> Value? {
		await withTaskGroup(of: Value?.self) { [central] group in
			group.addTask {
				for await advertisement in await central.advertisements() where advertisement.id == id {
					if let value = advertisement.manufacturerData.flatMap(transform) { return value }
				}
				return nil
			}
			group.addTask {
				try? await Task.sleep(for: timeout)
				return nil
			}
			defer { group.cancelAll() }
			return await group.next() ?? nil
		}
	}

	static func displayName(_ name: String) -> String {
		name.trimmingCharacters(in: .whitespacesAndNewlines.union(.controlCharacters))
	}

	private func receive(_ advertisement: BluetoothAdvertisement) {
		if let data = advertisement.manufacturerData { manufacturerData[advertisement.id] = data }
		guard let name = advertisement.name.map(Self.displayName), let brand = brand(name) else { return }

		let signal = advertisement.signalStrength
		guard let index = devices.firstIndex(where: { $0.id == advertisement.id }) else {
			devices.append(
				DiscoveredDevice(id: advertisement.id, name: name, brand: brand, signalStrength: signal)
			)
			return
		}
		if signal != Self.unavailableSignal,
			abs(devices[index].signalStrength - signal) >= Self.minimumSignalChange
		{
			devices[index].signalStrength = signal
		}
	}
}
