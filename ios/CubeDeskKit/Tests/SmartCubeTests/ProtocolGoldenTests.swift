import CubeDeskPuzzles
import Foundation
import Testing
@testable import CubeDeskSmartCube

struct ProtocolGoldenTests {
	private let golden: [String: Any]

	init() throws {
		golden = try GoldenFile.load("protocols")
	}

	@Test func replaysTranscripts() throws {
		let transcripts = try #require(golden["transcripts"] as? [[String: Any]])
		#expect(!transcripts.isEmpty)
		for (index, transcript) in transcripts.enumerated() {
			try replay(transcript, index: index)
		}
	}

	private func replay(_ transcript: [String: Any], index: Int) throws {
		let name = try string(transcript["name"])
		let services = try #require(transcript["services"] as? [String])
		let defaultService = try string(transcript["service"])
		let steps = try #require(transcript["steps"] as? [[String: Any]])
		let family = try #require(SmartCubeFamily(name: name))
		let resolution = SmartCubeDriverResolution(family: family, name: name, services: Set(services))

		var driver: any SmartCubeDriver
		switch try #require(resolution) {
		case .tracked(let resolved), .untracked(let resolved):
			driver = resolved
		case .encrypted(let makeDriver):
			driver = makeDriver(try #require(MACAddress(try string(transcript["mac"]))))
		}
		#expect(writes(in: driver.start()) == transcript["start"] as? [String], "\(name)")

		for (step, input) in steps.enumerated() {
			let context: Comment = "transcript \(index) \(name) step \(step)"
			let expectedWrites = input["w"] as? [String]
			if let command = input["cmd"] as? String {
				let operations = driver.operations(for: try #require(commands[command])) ?? []
				#expect(writes(in: operations) == expectedWrites, context)
				continue
			}

			let output = driver.receive(
				[UInt8](hex: try string(input["d"])),
				from: GATTCharacteristic(
					service: input["s"] as? String ?? defaultService,
					id: try string(input["c"])
				),
				at: try #require(input["t"] as? Double) / 1000
			)
			#expect(output.disconnects == (input["x"] != nil), context)
			if output.disconnects { continue }
			if let expectedWrites { #expect(writes(in: output.operations) == expectedWrites, context) }
			let expected = try #require(input["e"] as? [[Any]])
			let isEqual = output.events.count == expected.count
				&& zip(output.events, expected).allSatisfy(matches)
			#expect(isEqual, "\(context) got \(output.events) expected \(expected)")
		}
	}

	private let commands: [String: SmartCubeCommand] = [
		"REQUEST_FACELETS": .requestFacelets,
		"REQUEST_BATTERY": .requestBattery,
		"REQUEST_RESET": .requestReset,
	]

	private func writes(in operations: [GATTOperation]) -> [String] {
		operations.compactMap { if case .write(_, let data) = $0 { data.hex } else { nil } }
	}

	private func matches(_ event: SmartCubeEvent, _ expected: [Any]) -> Bool {
		switch event {
		case .move(let serial, let turn):
			let expectedSerial = expected[1] as? Int
			return expected[0] as? String == "M" && expected[2] as? String == turn.notation
				&& (expectedSerial == -1 || expectedSerial == serial)
		case .facelets(let serial, let state):
			return expected[0] as? String == "F" && expected[1] as? Int == serial
				&& expected[2] as? String == state.facelets
		case .battery(let level):
			return expected[0] as? String == "B" && expected[1] as? Int == level
		case .gyro(let orientation):
			let values = expected.dropFirst().compactMap { $0 as? Double }
			return expected[0] as? String == "G"
				&& zip(values, [orientation.x, orientation.y, orientation.z, orientation.w])
					.allSatisfy { abs($0 - $1) < 1e-12 }
		}
	}

	@Test func requestsHistoryAcrossTheSerialWrap() {
		var buffer = GanMoveBuffer(messageLength: 16, historyCommand: [0x68, 0x03])
		_ = buffer.handleFacelets(serial: 0, state: .solved, at: 0)
		let output = buffer.handleMove(serial: 255, faceMask: 2, direction: 0, at: 0)
		#expect(output.messages == [[UInt8](padding: [0x68, 0x03, 255, 0, 0, 0], to: 16)])
		#expect(output.events.isEmpty)
	}

	@Test func parsesTimerEvents() throws {
		for sample in try #require(golden["timer"] as? [[Any]]) {
			let expected = sample[1] as? [Any]
			let event = GanTimerProtocol.parse([UInt8](hex: try string(sample[0])))
			let actual: (String, Int?)? = switch event {
			case .handsOn: ("HANDS_ON", nil)
			case .handsOff: ("HANDS_OFF", nil)
			case .ready: ("READY", nil)
			case .running: ("RUNNING", nil)
			case .stopped(let milliseconds): ("STOPPED", milliseconds)
			case .reset: ("RESET", nil)
			case .disconnected, nil: nil
			}
			#expect(actual?.0 == expected?.first as? String)
			#expect(actual?.1 == expected?.dropFirst().first as? Int)
		}
	}

	@Test func findsMACAddresses() throws {
		for sample in try #require(golden["macs"] as? [[Any]]) {
			let family = try #require(SmartCubeFamily(name: try string(sample[0])))
			let data = [UInt8](hex: try string(sample[1]))
			#expect(family.advertisedAddress(manufacturerData: data)?.description == sample[2] as? String)
		}
		for sample in try #require(golden["guesses"] as? [[Any]]) {
			let name = try string(sample[0])
			let guesses = SmartCubeFamily(name: name)?.likelyAddresses(name: name).map(\.description) ?? []
			#expect(guesses == sample[1] as? [String], "\(name)")
		}
		for sample in try #require(golden["parse"] as? [[Any]]) {
			#expect(MACAddress(try string(sample[0]))?.description == sample[1] as? String)
		}
		for sample in try #require(golden["puzzles"] as? [[String]]) {
			let puzzle = SmartCubeFamily.gan.puzzle(name: sample[0])
			#expect(puzzle.eventType == sample[1])
		}
	}

	@Test func tracksCubeState() throws {
		for sample in try #require(golden["states"] as? [[String]]) {
			var state = try #require(CubeState(facelets: sample[0]))
			#expect(state.facelets == sample[0])
			state.apply(try #require(CubeTurn.parse(sample[1])))
			#expect(state.facelets == sample[2])
		}
		for sample in try #require(golden["solved2x2"] as? [[Any]]) {
			let state = try #require(CubeState(facelets: try string(sample[0])))
			#expect(SmartPuzzle.cube2x2.isSolved(state) == sample[1] as? Bool)
		}
	}

	@Test func simplifiesAndEncodesTurns() throws {
		for sample in try #require(golden["simplify"] as? [[String]]) {
			let turns = TurnSequence.simplify(try #require(CubeTurn.parse(sample[0])))
			#expect(turns.map(\.notation).joined(separator: " ") == sample[1])
			#expect(TurnSequence.undo(turns).map(\.notation).joined(separator: " ") == sample[2])
		}
		for sample in try #require(golden["encoded"] as? [[Any]]) {
			let turns = try #require(sample[0] as? [[Any]]).map { turn in
				SmartTurn(
					try #require(CubeTurn(try string(turn[0]))),
					completedAt: Date(timeIntervalSince1970: (turn[1] as? Double ?? 0) / 1000)
				)
			}
			#expect(SmartTurnCoding.encode(turns) == sample[1] as? String)
			let decoded = SmartTurnCoding.decode(try string(sample[1]))
			#expect(decoded?.map(\.completedAtMilliseconds) == sample[2] as? [Int])
		}
		let legacy = try #require(golden["legacy"] as? [Any])
		let decoded = try #require(SmartTurnCoding.decode(try string(legacy[0])))
		let expected = try #require(legacy[1] as? [[Any]])
		#expect(decoded.map(\.turn) == expected.map { $0[0] as? String })
		#expect(decoded.map(\.completedAtMilliseconds) == expected.map { $0[1] as? Int })
	}
}
