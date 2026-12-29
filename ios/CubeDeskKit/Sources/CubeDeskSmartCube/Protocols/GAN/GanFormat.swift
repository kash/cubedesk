import CubeDeskPuzzles

// Adapted from gan-web-bluetooth (MIT) by Andy Fedotov
enum GanFormat {
	static let solvedState: [UInt8] = [
		0x05, 0x39, 0x77, 0x00, 0x00, 0x01, 0x23, 0x45, 0x67, 0x89, 0xAB,
	]

	struct FaceletLayout {
		let cornerPermutation: Int
		let cornerOrientation: Int
		let edgePermutation: Int
		let edgeOrientation: Int
	}

	static func readState(
		_ message: BitReader,
		layout: FaceletLayout,
		cornersOnly: Bool = false
	) -> CubeState? {
		var cornerPermutation = (0..<7).map { message.bits(layout.cornerPermutation + $0 * 3, 3) }
		var cornerOrientation = (0..<7).map { message.bits(layout.cornerOrientation + $0 * 2, 2) }
		var edgePermutation = (0..<11).map {
			cornersOnly ? $0 : message.bits(layout.edgePermutation + $0 * 4, 4)
		}
		var edgeOrientation = (0..<11).map {
			cornersOnly ? 0 : message.bits(layout.edgeOrientation + $0, 1)
		}
		cornerPermutation.append(28 - cornerPermutation.reduce(0, +))
		cornerOrientation.append((3 - cornerOrientation.reduce(0, +) % 3) % 3)
		edgePermutation.append(66 - edgePermutation.reduce(0, +))
		edgeOrientation.append(edgeOrientation.reduce(0, +) % 2)

		return CubeState(
			cornerPermutation: cornerPermutation,
			cornerOrientation: cornerOrientation,
			edgePermutation: edgePermutation,
			edgeOrientation: edgeOrientation
		)
	}

	static func readOrientation(_ message: BitReader, at start: Int) -> SmartCubeOrientation {
		func component(_ index: Int) -> Double {
			let value = message.bits(start + index * 16, 16)
			return (value >> 15 == 1 ? -1 : 1) * Double(value & 0x7FFF) / 0x7FFF
		}
		return SmartCubeOrientation(x: component(1), y: component(3), z: -component(2), w: component(0))
	}
}
