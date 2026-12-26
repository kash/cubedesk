import CubeDeskPuzzles
import Foundation
import Observation
import simd

@MainActor
@Observable
public final class SmartCubeManager {
	public enum Phase: Equatable, Sendable {
		case disconnected
		case reconnecting
		case connecting
		case needsMACAddress
		case needsSolvedConfirmation
		case connected
	}

	public enum Event: Sendable {
		case connected(ConnectedSmartCube, CubeState)
		case turns([SmartTurn])
		case markedSolved
		case disconnected
	}

	private enum AddressResponse {
		case submit(MACAddress)
		case retry
	}

	private struct Target {
		let id: UUID
		let name: String
		let family: SmartCubeFamily
	}

	private static let connectTimeout: Duration = .seconds(15)
	private static let stateTimeout: Duration = .seconds(5)
	private static let guessTimeout: Duration = .seconds(2)
	private static let firstAddressTimeout: Duration = .seconds(4)
	private static let retryAddressTimeout: Duration = .seconds(10)

	public private(set) var phase = Phase.disconnected
	public private(set) var cube: ConnectedSmartCube?
	public private(set) var state = CubeState.solved
	public private(set) var batteryLevel: Int?
	public private(set) var hasGyroscope = false
	public private(set) var error: SmartDeviceError?

	@ObservationIgnored public private(set) var orientation: simd_quatd?
	@ObservationIgnored public var onEvent: ((Event) -> Void)?
	@ObservationIgnored public var onOrientation: ((simd_quatd?) -> Void)?
	@ObservationIgnored public var knownCubes: [KnownSmartCube] = []

	public var discoveredCubes: [DiscoveredDevice] { scanner.devices }
	public var isScanning: Bool { scanner.isScanning }
	public var bluetoothAvailability: BluetoothAvailability { scanner.availability }

	private let scanner: DeviceScanner
	@ObservationIgnored private let store: SmartDeviceStore
	@ObservationIgnored private let loop = ConnectionLoop()
	@ObservationIgnored private let addressResponse = PendingResponse<AddressResponse>()
	@ObservationIgnored private let solvedConfirmation = PendingResponse<Bool>()
	@ObservationIgnored private var session: SmartCubeSession?
	@ObservationIgnored private var orientationBasis: simd_quatd?

	public convenience init() {
		self.init(central: CoreBluetoothCentral.shared, defaults: .standard)
	}

	init(central: any BluetoothCentral, defaults: UserDefaults) {
		store = SmartDeviceStore(defaults: defaults)
		scanner = DeviceScanner(central: central) { name in
			SmartCubeFamily(name: name)?.brand(name: name)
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
		guard let family = SmartCubeFamily(name: device.name) else {
			error = .unsupportedCube
			return
		}
		start(Target(id: device.id, name: device.name, family: family), waitsForDevice: false)
	}

	public func reconnectToLastCube() {
		guard
			phase == .disconnected, scanner.central.isAuthorized,
			let device = store.lastDevice(.cube), let family = SmartCubeFamily(name: device.name)
		else { return }
		start(Target(id: device.id, name: device.name, family: family), waitsForDevice: true)
	}

	public func disconnect(forget: Bool = true) {
		if forget { store.setLastDevice(nil, kind: .cube) }
		loop.stop()
		clear()
		phase = .disconnected
	}

	public func forget(deviceID: String) {
		let isCurrent = cube?.deviceID == deviceID
		let isLast = store.lastDevice(.cube).map { identifier(for: $0.id) == deviceID } ?? false
		if isCurrent || isLast { disconnect() }
	}

	public func submitMACAddress(_ address: MACAddress) {
		addressResponse.resolve(.submit(address))
	}

	public func retryMACAddress() {
		addressResponse.resolve(.retry)
	}

	public func confirmSolved() {
		solvedConfirmation.resolve(true)
	}

	public func markSolved() {
		guard phase == .connected, let session else { return }
		state = .solved
		onEvent?(.markedSolved)
		Task {
			await session.send(.requestReset)
			await session.send(.requestFacelets)
		}
	}

	public func resetOrientation() {
		orientationBasis = nil
	}

	private func start(_ target: Target, waitsForDevice: Bool) {
		clear()
		error = nil
		state = .solved
		phase = waitsForDevice ? .reconnecting : .connecting
		scanner.observeAvailability()
		loop.start(
			waitsForDevice: waitsForDevice,
			connect: { [weak self] waitsForDevice in
				guard let self else { throw CancellationError() }
				let (session, state) = try await establish(target, waitsForDevice: waitsForDevice)
				if !Task.isCancelled { connected(target, session: session, state: state) }
				return { [weak self] in
					for await event in session.events {
						guard !Task.isCancelled else { break }
						self?.handle(event)
					}
					await session.close()
				}
			},
			dropped: { [weak self] in
				guard let self else { return false }
				clear()
				phase = .reconnecting
				onEvent?(.disconnected)
				return true
			},
			failed: { [weak self] error in
				guard let self else { return }
				clear()
				phase = .disconnected
				self.error = switch error {
				case let error as SmartDeviceError: error
				case BluetoothError.unavailable: .bluetoothUnavailable
				default: .cubeConnectionFailed
				}
			}
		)
	}

	private func clear() {
		cube = nil
		session = nil
		batteryLevel = nil
		orientationBasis = nil
		if orientation != nil { follow(nil) }
	}

	private func advance(to phase: Phase) throws {
		try Task.checkCancellation()
		self.phase = phase
	}

	private func establish(
		_ target: Target,
		waitsForDevice: Bool
	) async throws -> (SmartCubeSession, CubeState) {
		if waitsForDevice {
			try advance(to: .reconnecting)
			try await scanner.waitUntilReady()
		}
		var addresses = knownAddresses(for: target)
		if target.family.usesMACAddress, addresses.isEmpty, !waitsForDevice,
			let advertised = await findAddress(of: target, timeout: Self.firstAddressTimeout)
		{
			addresses.append(advertised)
		}

		let session = try await open(target, waitsForDevice: waitsForDevice)
		do {
			try advance(to: .connecting)
			let resolution = SmartCubeDriverResolution(
				family: target.family, name: target.name, services: session.services
			)
			switch resolution {
			case .tracked(let driver):
				guard let state = await session.readState(using: driver, timeout: Self.stateTimeout) else {
					throw SmartDeviceError.unreadableState
				}
				return (session, state)
			case .untracked(let driver):
				await session.begin(driver)
				if waitsForDevice { return (session, state) }
				try await confirmSolved(session)
				return (session, .solved)
			case .encrypted(let makeDriver):
				if let state = try await readState(
					of: target, in: session, addresses: addresses, makeDriver: makeDriver
				) {
					return (session, state)
				}
			case nil:
				throw session.isTimer ? SmartDeviceError.timerInsteadOfCube : .unsupportedCube
			}
		} catch {
			await session.close()
			throw error
		}
		await session.close()
		return try await establishWithRequestedAddress(target)
	}

	private func open(_ target: Target, waitsForDevice: Bool) async throws -> SmartCubeSession {
		let connection = waitsForDevice
			? try await scanner.central.connect(to: target.id)
			: try await scanner.central.connect(to: target.id, timeout: Self.connectTimeout)
		return SmartCubeSession(connection)
	}

	private func knownAddresses(for target: Target) -> [MACAddress] {
		let advertised = scanner.lastManufacturerData(for: target.id)
			.flatMap(target.family.advertisedAddress)
		let saved = Set(
			knownCubes
				.filter { DeviceScanner.displayName($0.name) == target.name }
				.compactMap { MACAddress($0.deviceID) }
		)
		let addresses = [advertised, store.address(for: target.id), saved.count == 1 ? saved.first : nil]
		return addresses.compactMap { $0 }
	}

	private func findAddress(of target: Target, timeout: Duration) async -> MACAddress? {
		let family = target.family
		return await scanner.waitForManufacturerData(from: target.id, timeout: timeout) {
			family.advertisedAddress(manufacturerData: $0)
		}
	}

	private func readState(
		of target: Target,
		in session: SmartCubeSession,
		addresses: [MACAddress],
		makeDriver: (MACAddress) -> any SmartCubeDriver
	) async throws -> CubeState? {
		let guesses = target.family.likelyAddresses(name: target.name)
		let attempts = addresses.map { ($0, Self.stateTimeout) } + guesses.map { ($0, Self.guessTimeout) }
		var tried: Set<MACAddress> = []
		for (address, timeout) in attempts where tried.insert(address).inserted {
			try Task.checkCancellation()
			if let state = await session.readState(using: makeDriver(address), timeout: timeout) {
				store.setAddress(address, for: target.id)
				return state
			}
			if await session.isClosed { throw BluetoothError.disconnected }
		}
		return nil
	}

	private func establishWithRequestedAddress(
		_ target: Target
	) async throws -> (SmartCubeSession, CubeState) {
		while true {
			try advance(to: .needsMACAddress)
			guard let response = await addressResponse.wait() else { throw CancellationError() }
			try advance(to: .connecting)

			let address: MACAddress
			switch response {
			case .submit(let submitted):
				address = submitted
			case .retry:
				let advertised = await findAddress(of: target, timeout: Self.retryAddressTimeout)
				try Task.checkCancellation()
				guard let advertised else { continue }
				address = advertised
			}

			let session = try await open(target, waitsForDevice: false)
			let resolution = SmartCubeDriverResolution(
				family: target.family, name: target.name, services: session.services
			)
			if case .encrypted(let makeDriver) = resolution,
				let state = await session.readState(
					using: makeDriver(address), timeout: Self.stateTimeout
				)
			{
				store.setAddress(address, for: target.id)
				return (session, state)
			}
			await session.close()
			if case .submit = response { throw SmartDeviceError.wrongMACAddress }
		}
	}

	private func confirmSolved(_ session: SmartCubeSession) async throws {
		try advance(to: .needsSolvedConfirmation)
		let watcher = Task { [solvedConfirmation] in
			await session.waitUntilClosed()
			solvedConfirmation.resolve(nil)
		}
		defer { watcher.cancel() }
		guard await solvedConfirmation.wait() == true else {
			try Task.checkCancellation()
			throw BluetoothError.disconnected
		}
	}

	private func connected(_ target: Target, session: SmartCubeSession, state: CubeState) {
		let cube = ConnectedSmartCube(
			name: target.name,
			brand: target.family.brand(name: target.name),
			puzzle: target.family.puzzle(name: target.name),
			deviceID: identifier(for: target.id)
		)
		self.session = session
		self.cube = cube
		self.state = state
		phase = .connected
		store.setLastDevice(SmartDeviceStore.Device(id: target.id, name: target.name), kind: .cube)
		Task { await session.activate() }
		onEvent?(.connected(cube, state))
	}

	private func identifier(for id: UUID) -> String {
		store.address(for: id)?.description ?? id.uuidString
	}

	private func handle(_ event: SmartCubeSession.Event) {
		switch event {
		case .turns(let turns, let date):
			state.apply(turns)
			onEvent?(.turns(turns.map { SmartTurn($0, completedAt: date) }))
		case .battery(let level):
			batteryLevel = level
		case .orientation(let reported):
			let current = simd_quatd(ix: reported.x, iy: reported.y, iz: reported.z, r: reported.w).normalized
			let basis = orientationBasis ?? current.conjugate
			orientationBasis = basis
			follow(basis * current)
		}
	}

	private func follow(_ orientation: simd_quatd?) {
		self.orientation = orientation
		if hasGyroscope != (orientation != nil) { hasGyroscope = orientation != nil }
		onOrientation?(orientation)
	}
}
