import CubeDeskPuzzles

enum SmartCubeCommand: CaseIterable, Sendable {
	case requestFacelets, requestBattery, requestReset
}

enum SmartCubeEvent: Equatable, Sendable {
	case move(serial: Int, turn: CubeTurn)
	case facelets(serial: Int, state: CubeState)
	case gyro(SmartCubeOrientation)
	case battery(Int)

	static func batteryLevel(_ level: Int) -> SmartCubeEvent {
		.battery(min(level, 100))
	}

	static func quarterTurn(serial: Int, face: CubeFace, counterclockwise: Bool) -> SmartCubeEvent {
		.move(serial: serial, turn: CubeTurn(face, counterclockwise ? .counterclockwise : .clockwise))
	}
}
