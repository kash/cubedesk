import CubeDeskData
import CubeDeskPuzzles
import CubeDeskSmartCube
import Observation
import simd

@MainActor
@Observable
final class SmartCubeController {
	private static let cornerOffsets = [0, 2, 6, 8]

	let manager: SmartCubeManager
	@ObservationIgnored private(set) var tracker = SmartSolveTracker()
	private(set) var phase = SmartSolveTracker.Phase.scrambling
	private(set) var puzzle = SmartPuzzle.cube3x3
	private(set) var isPuzzleMismatched = false
	private(set) var scrambleProgress = SmartScrambleProgress.steps([])
	private(set) var deviceID: String?
	private(set) var isActive = false

	@ObservationIgnored private(set) lazy var stage = CubeStage()
	@ObservationIgnored var onOutcome: ((SmartSolveTracker.Outcome) -> Void)?
	@ObservationIgnored var onPuzzleChosen: ((SmartPuzzle) -> Void)?
	@ObservationIgnored var onLinkChanged: ((Bool) -> Void)?
	@ObservationIgnored private let devices: SmartDeviceStore
	@ObservationIgnored private var isChoosing = false

	init(manager: SmartCubeManager, devices: SmartDeviceStore) {
		self.manager = manager
		self.devices = devices
	}

	var isConnected: Bool { manager.phase == .connected }

	var needsSolve: Bool { phase == .needsSolve }

	func activate() {
		guard !isActive else { return }
		isActive = true
		manager.onEvent = { [weak self] in self?.handle($0) }
		manager.onOrientation = { [weak self] orientation in
			self?.stage.follow(orientation.map { simd_quatf(vector: simd_float4($0.vector)) })
		}
		reconnect()
	}

	func connect(to device: DiscoveredDevice) {
		isChoosing = true
		manager.connect(to: device)
	}

	func reconnect() {
		isChoosing = false
		manager.knownCubes = devices.devices.map { KnownSmartCube(name: $0.originalName, deviceID: $0.deviceID) }
		manager.reconnectToLastCube()
	}

	func deactivate() {
		guard isActive else { return }
		isActive = false
		manager.stopScanning()
		manager.disconnect(forget: false)
		manager.onEvent = nil
		manager.onOrientation = nil
	}

	func follow(scramble: String, eventType: String, startsWithTurns: Bool) {
		if tracker.eventType != eventType { tracker.eventType = eventType }
		if tracker.scramble != scramble { tracker.scramble = scramble }
		if tracker.startsWithTurns != startsWithTurns { tracker.startsWithTurns = startsWithTurns }
		publish()
	}

	func cancelSolve() {
		tracker.cancelSolve()
		publish()
	}

	private func publish() {
		if phase != tracker.phase { phase = tracker.phase }
		if puzzle != tracker.puzzle { puzzle = tracker.puzzle }
		if isPuzzleMismatched != tracker.isPuzzleMismatched { isPuzzleMismatched = tracker.isPuzzleMismatched }
		let progress = tracker.scrambleProgress
		if scrambleProgress != progress { scrambleProgress = progress }
	}

	private func handle(_ event: SmartCubeManager.Event) {
		switch event {
		case .connected(let cube, let state):
			deviceID = devices.register(name: cube.name, deviceID: cube.deviceID).id
			stage.setSize(cube.puzzle == .cube2x2 ? 2 : 3, animated: false)
			stage.setState(facelets: Self.facelets(of: state, puzzle: cube.puzzle))
			let outcome = tracker.cubeConnected(state: state, puzzle: cube.puzzle)
			publish()
			if isChoosing { onPuzzleChosen?(cube.puzzle) }
			isChoosing = false
			if tracker.isSolving { onLinkChanged?(true) }
			if let outcome { onOutcome?(outcome) }
		case .turns(let turns):
			for turn in turns { stage.enqueue(turn.turn) }
			let outcomes = tracker.apply(turns)
			publish()
			for outcome in outcomes { onOutcome?(outcome) }
		case .markedSolved:
			tracker.markSolved()
			publish()
			stage.resetToSolved()
		case .disconnected:
			stage.follow(nil)
			if tracker.isSolving { onLinkChanged?(false) }
		}
	}

	private static func facelets(of state: CubeState, puzzle: SmartPuzzle) -> String {
		let facelets = Array(state.facelets)
		guard puzzle == .cube2x2 else { return String(facelets) }
		return String(stride(from: 0, to: 54, by: 9).flatMap { face in cornerOffsets.map { facelets[face + $0] } })
	}
}
