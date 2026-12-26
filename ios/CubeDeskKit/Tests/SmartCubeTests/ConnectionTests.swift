import CubeDeskPuzzles
import Foundation
import Testing
@testable import CubeDeskSmartCube

@MainActor
struct ConnectionTests {
	private let defaults: UserDefaults

	init() throws {
		defaults = try #require(UserDefaults(suiteName: "SmartCubeTests.\(UUID().uuidString)"))
	}

	private func waitUntil(_ condition: () async -> Bool) async throws {
		let deadline = ContinuousClock.now + .seconds(30)
		while await !condition() {
			try #require(ContinuousClock.now < deadline, "Timed out")
			try await Task.sleep(for: .milliseconds(5))
		}
	}

	private func connect(_ manager: SmartCubeManager) async throws {
		manager.startScanning()
		try await waitUntil { !manager.discoveredCubes.isEmpty }
		manager.connect(to: try #require(manager.discoveredCubes.first))
	}

	@Test(arguments: SmartPuzzle.allCases)
	func timesASolve(puzzle: SmartPuzzle) async throws {
		let cube = SimulatedSmartCube(puzzle: puzzle)
		let manager = SmartCubeManager(simulating: [cube], defaults: defaults)
		var tracker = SmartSolveTracker(scramble: "R U2 F'", eventType: puzzle.eventType)
		var outcomes: [SmartSolveTracker.Outcome] = []
		manager.onEvent = { event in
			switch event {
			case .connected(let cube, let state):
				outcomes += [tracker.cubeConnected(state: state, puzzle: cube.puzzle)].compactMap { $0 }
			case .turns(let turns): outcomes += tracker.apply(turns)
			case .markedSolved: tracker.markSolved()
			case .disconnected: break
			}
		}
		try await connect(manager)
		try await waitUntil { manager.phase == .connected && manager.batteryLevel == 85 }
		#expect(manager.cube?.puzzle == puzzle)
		#expect(manager.cube?.deviceID == cube.macAddress.description)

		await cube.perform(try #require(CubeTurn.parse("R U2 F'")), interval: .milliseconds(1))
		try await waitUntil { tracker.scrambleProgress == .ready }
		await cube.turn(CubeTurn(.front))
		await cube.turnWithoutSending(CubeTurn(.up))
		await cube.turn(CubeTurn(.up))
		await cube.turn(CubeTurn(.right, .counterclockwise))
		try await waitUntil { outcomes.count == 2 }

		guard case .finished(let solve) = outcomes[1] else { throw BluetoothError.timedOut }
		#expect(solve.scramble == "R U2 F'")
		#expect(solve.turnCount == 4)
		#expect(SmartTurnCoding.decode(try #require(solve.encodedTurns))?.map(\.turn) == ["F", "U", "U", "R'"])
		manager.disconnect()
	}

	@Test func reconnectsAfterADropAndRelaunch() async throws {
		let cube = SimulatedSmartCube()
		let manager = SmartCubeManager(simulating: [cube], defaults: defaults)
		try await connect(manager)
		try await waitUntil { manager.phase == .connected }
		await cube.sleep()
		try await waitUntil { manager.phase == .reconnecting }
		await cube.turnWithoutSending(CubeTurn(.left))
		await cube.wake()
		try await waitUntil { manager.phase == .connected }
		#expect(await manager.state == cube.state)

		manager.disconnect(forget: false)
		#expect(manager.phase == .disconnected)
		let relaunched = SmartCubeManager(simulating: [cube], defaults: defaults)
		relaunched.reconnectToLastCube()
		try await waitUntil { relaunched.phase == .connected }
		relaunched.disconnect()
		relaunched.reconnectToLastCube()
		#expect(relaunched.phase == .disconnected)
	}

	@Test func forgetsASleepingCube() async throws {
		let cube = SimulatedSmartCube()
		let manager = SmartCubeManager(simulating: [cube], defaults: defaults)
		try await connect(manager)
		try await waitUntil { manager.phase == .connected }
		await cube.sleep()
		try await waitUntil { manager.phase == .reconnecting }
		manager.forget(deviceID: "00:00:00:00:00:00")
		#expect(manager.phase == .reconnecting)
		manager.forget(deviceID: cube.macAddress.description)
		#expect(manager.phase == .disconnected)
		manager.reconnectToLastCube()
		#expect(manager.phase == .disconnected)
	}

	@Test func tellsCubesAndTimersApart() async throws {
		let cubes = SmartCubeManager(central: SimulatedBluetoothCentral([SimulatedSmartTimer()]), defaults: defaults)
		try await connect(cubes)
		try await waitUntil { cubes.error != nil }
		#expect(cubes.error == .timerInsteadOfCube)

		let timers = SmartTimerManager(central: SimulatedBluetoothCentral([SimulatedSmartCube()]), defaults: defaults)
		timers.startScanning()
		try await waitUntil { !timers.discoveredTimers.isEmpty }
		timers.connect(to: try #require(timers.discoveredTimers.first))
		try await waitUntil { timers.error != nil }
		#expect(timers.error == .cubeInsteadOfTimer)
	}

	@Test func asksForAMissingMACAddress() async throws {
		let cube = SimulatedSmartCube(advertisesMACAddress: false)
		let manager = SmartCubeManager(simulating: [cube], defaults: defaults)
		try await connect(manager)
		try await waitUntil { manager.phase == .needsMACAddress }
		manager.submitMACAddress(cube.macAddress)
		try await waitUntil { manager.phase == .connected }

		manager.disconnect()
		let other = SmartCubeManager(simulating: [cube], defaults: defaults)
		try await connect(other)
		try await waitUntil { other.phase == .connected }
		other.disconnect()
	}

	@Test func reportsTimerEvents() async throws {
		let timer = SimulatedSmartTimer()
		let manager = SmartTimerManager(simulating: [timer], defaults: defaults)
		var events: [SmartTimerEvent] = []
		manager.onEvent = { event, _ in events.append(event) }
		manager.startScanning()
		try await waitUntil { !manager.discoveredTimers.isEmpty }
		manager.connect(to: try #require(manager.discoveredTimers.first))
		try await waitUntil { manager.phase == .connected }
		await timer.placeHands()
		await timer.getReady()
		await timer.start()
		await timer.stop(milliseconds: 72_345)
		try await waitUntil { manager.activity == .stopped }
		#expect(events == [.handsOn, .ready, .running, .stopped(milliseconds: 72_345)])
		manager.disconnect()
	}
}
