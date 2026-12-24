struct TwoPhaseCube: Equatable, Sendable {
	var corners: SIMD8<UInt8>
	var edges: SIMD16<UInt8>

	static let solved = TwoPhaseCube(
		corners: [0, 1, 2, 3, 4, 5, 6, 7],
		edges: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 0, 0, 0, 0]
	)

	func turned(by other: TwoPhaseCube) -> TwoPhaseCube {
		TwoPhaseCube(
			corners: Self.multiplyCorners(corners, other.corners),
			edges: Self.multiplyEdges(edges, other.edges)
		)
	}

	func inverted() -> TwoPhaseCube {
		var result = Self.solved
		for position in 0..<12 {
			result.edges[Int(edges[position] & 0xf)] = UInt8(position) | edges[position] & 0x10
		}
		for position in 0..<8 {
			let twist = [0, 0x20, 0x10][Int(corners[position] >> 4)]
			result.corners[Int(corners[position] & 0xf)] = UInt8(position + twist)
		}
		return result
	}

	@inline(__always)
	static func multiplyEdges(_ a: SIMD16<UInt8>, _ b: SIMD16<UInt8>) -> SIMD16<UInt8> {
		var product = SIMD16<UInt8>()
		for index in 0..<12 {
			product[index] = a[Int(b[index] & 0xf)] ^ (b[index] & 0x10)
		}
		return product
	}

	@inline(__always)
	static func multiplyCorners(_ a: SIMD8<UInt8>, _ b: SIMD8<UInt8>) -> SIMD8<UInt8> {
		var product = SIMD8<UInt8>()
		for index in 0..<8 {
			let corner = a[Int(b[index] & 0xf)]
			let twist = (corner >> 4 + b[index] >> 4) % 3
			product[index] = corner & 0xf | twist << 4
		}
		return product
	}

	static func multiplyMirroredCorners(_ a: SIMD8<UInt8>, _ b: SIMD8<UInt8>) -> SIMD8<UInt8> {
		var product = SIMD8<UInt8>()
		for index in 0..<8 {
			let corner = a[Int(b[index] & 0xf)]
			let first = corner >> 4
			let second = b[index] >> 4
			let twist = (first + (first < 3 ? second : 6 - second)) % 3
			let isMirrored = (first < 3) != (second < 3)
			product[index] = corner & 0xf | (twist + (isMirrored ? 3 : 0)) << 4
		}
		return product
	}
}
