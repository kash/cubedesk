import CubeDeskPuzzles
import simd

extension CubeFace {
	var normal: SIMD3<Int> {
		switch self {
		case .up: SIMD3(0, 1, 0)
		case .right: SIMD3(1, 0, 0)
		case .front: SIMD3(0, 0, 1)
		case .down: SIMD3(0, -1, 0)
		case .left: SIMD3(-1, 0, 0)
		case .back: SIMD3(0, 0, -1)
		}
	}

	var columnDirection: SIMD3<Int> {
		switch self {
		case .up, .front, .down: SIMD3(1, 0, 0)
		case .right: SIMD3(0, 0, -1)
		case .left: SIMD3(0, 0, 1)
		case .back: SIMD3(-1, 0, 0)
		}
	}

	var rowDirection: SIMD3<Int> {
		switch self {
		case .up: SIMD3(0, 0, 1)
		case .down: SIMD3(0, 0, -1)
		case .right, .front, .left, .back: SIMD3(0, -1, 0)
		}
	}
}
