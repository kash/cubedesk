import CubeDeskPuzzles
import Foundation

// Adapted from gan-web-bluetooth (MIT) by Andy Fedotov
struct GanMoveBuffer: Sendable {
	private struct Move {
		let serial: Int
		let face: CubeFace
		let counterclockwise: Bool
	}

	private static let faceMasks = [2, 32, 8, 1, 16, 4]
	private static let historyFaceCodes = [1, 5, 3, 0, 4, 2]
	private static let settleTime: TimeInterval = 0.5
	private static let maximumPendingMoves = 16

	let messageLength: Int
	let historyCommand: [UInt8]

	private var serial: Int?
	private var lastSerial: Int?
	private var lastMoveTime: TimeInterval?
	private var pending: [Move] = []

	init(messageLength: Int, historyCommand: [UInt8]) {
		self.messageLength = messageLength
		self.historyCommand = historyCommand
	}

	mutating func handleMove(
		serial rawSerial: Int,
		faceMask: Int,
		direction: Int,
		at time: TimeInterval
	) -> CubeMessageOutput {
		guard lastSerial != nil else { return CubeMessageOutput() }
		lastMoveTime = time
		let serial = rawSerial & 0xFF
		self.serial = serial
		if let index = Self.faceMasks.firstIndex(of: faceMask) {
			pending.append(
				Move(serial: serial, face: CubeFace.allCases[index], counterclockwise: direction == 1)
			)
		}

		var output = CubeMessageOutput(events: releaseMoves())
		if let head = pending.first, let lastSerial {
			output.messages.append(
				historyRequest(from: head.serial, count: (head.serial - lastSerial) & 0xFF)
			)
		}
		output.disconnects = pending.count > Self.maximumPendingMoves
		return output
	}

	mutating func handleHistory(
		_ message: BitReader,
		startBit: Int,
		startSerial: Int,
		count: Int
	) -> CubeMessageOutput {
		for index in 0..<max(0, count) {
			let code = message.bits(startBit + 4 * index, 3)
			guard let faceIndex = Self.historyFaceCodes.firstIndex(of: code) else { continue }
			insertMissed(
				Move(
					serial: (startSerial - index) & 0xFF,
					face: CubeFace.allCases[faceIndex],
					counterclockwise: message.bits(startBit + 3 + 4 * index, 1) == 1
				)
			)
		}
		return CubeMessageOutput(events: releaseMoves())
	}

	mutating func handleFacelets(
		serial rawSerial: Int,
		state: CubeState?,
		at time: TimeInterval
	) -> CubeMessageOutput {
		guard let state else { return CubeMessageOutput() }
		let serial = rawSerial & 0xFF
		self.serial = serial

		var output = CubeMessageOutput(events: [.facelets(serial: serial, state: state)])
		if let lastSerial, let lastMoveTime, time - lastMoveTime > Self.settleTime {
			let missed = (serial - lastSerial) & 0xFF
			if missed > 0, serial != 0 {
				let start = pending.first?.serial ?? (serial + 1) & 0xFF
				output.messages.append(historyRequest(from: start, count: missed + 1))
			}
		}
		lastSerial = lastSerial ?? serial
		return output
	}

	private func historyRequest(from serial: Int, count: Int) -> [UInt8] {
		let start = serial % 2 == 0 ? (serial - 1) & 0xFF : serial
		let evenCount = min(count + count % 2, start + 1)
		return [UInt8](
			padding: historyCommand + [UInt8(start), 0, UInt8(truncatingIfNeeded: evenCount), 0],
			to: messageLength
		)
	}

	private mutating func releaseMoves() -> [SmartCubeEvent] {
		var events: [SmartCubeEvent] = []
		while let head = pending.first {
			if let lastSerial, (head.serial - lastSerial) & 0xFF > 1 { break }
			pending.removeFirst()
			lastSerial = head.serial
			events.append(
				.quarterTurn(
					serial: head.serial,
					face: head.face,
					counterclockwise: head.counterclockwise
				)
			)
		}
		return events
	}

	private mutating func insertMissed(_ move: Move) {
		guard let lastSerial, let serial else { return }
		if let head = pending.first {
			guard !pending.contains(where: { $0.serial == move.serial }) else { return }
			let gap = (head.serial - lastSerial) & 0xFF
			let position = (move.serial - lastSerial) & 0xFF
			if position > 0, position < gap, move.serial == (head.serial - 1) & 0xFF {
				pending.insert(move, at: 0)
			}
		} else {
			let gap = (serial - lastSerial) & 0xFF
			let position = (move.serial - lastSerial) & 0xFF
			if position > 0, position <= gap {
				pending.insert(move, at: 0)
			}
		}
	}
}
