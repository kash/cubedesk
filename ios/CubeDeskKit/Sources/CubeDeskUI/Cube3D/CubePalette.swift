import CubeDeskPuzzles
import CoreGraphics

public struct CubePalette: Hashable, Sendable {
	public var up: UInt32
	public var right: UInt32
	public var front: UInt32
	public var down: UInt32
	public var left: UInt32
	public var back: UInt32

	public init(up: UInt32, right: UInt32, front: UInt32, down: UInt32, left: UInt32, back: UInt32) {
		self.up = up
		self.right = right
		self.front = front
		self.down = down
		self.left = left
		self.back = back
	}

	public static let standard = CubePalette(
		up: 0xF7F7F5, right: 0xE8303A, front: 0x12C566, down: 0xFFD60A, left: 0xFF7A1A, back: 0x1F62F0
	)

	public subscript(face: CubeFace) -> UInt32 {
		switch face {
		case .up: up
		case .right: right
		case .front: front
		case .down: down
		case .left: left
		case .back: back
		}
	}

	static func components(_ color: UInt32) -> SIMD3<Float> {
		SIMD3(Float(color >> 16 & 0xFF), Float(color >> 8 & 0xFF), Float(color & 0xFF)) / 255
	}

	static let body: UInt32 = 0x060607
	static let swatchCount = CubeFace.allCases.count + 1

	var swatches: [UInt32] {
		[Self.body] + CubeFace.allCases.map { self[$0] }
	}

	static func swatchCoordinate(_ swatch: UInt8) -> SIMD2<Float> {
		SIMD2((Float(swatch) + 0.5) / Float(swatchCount), 0.5)
	}
}
