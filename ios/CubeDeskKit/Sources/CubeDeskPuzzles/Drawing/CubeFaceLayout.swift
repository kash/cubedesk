struct CubeFaceLayout: Sendable {
	let color: StickerColor
	let column: Int
	let row: Int
	let normal: SIMD3<Int>
	let right: SIMD3<Int>
	let down: SIMD3<Int>

	var isFront: Bool {
		color == .green
	}

	static let all = [
		CubeFaceLayout(color: .white, column: 1, row: 0, normal: [0, 1, 0], right: [1, 0, 0], down: [0, 0, 1]),
		CubeFaceLayout(color: .orange, column: 0, row: 1, normal: [-1, 0, 0], right: [0, 0, 1], down: [0, -1, 0]),
		CubeFaceLayout(color: .green, column: 1, row: 1, normal: [0, 0, 1], right: [1, 0, 0], down: [0, -1, 0]),
		CubeFaceLayout(color: .red, column: 2, row: 1, normal: [1, 0, 0], right: [0, 0, -1], down: [0, -1, 0]),
		CubeFaceLayout(color: .blue, column: 3, row: 1, normal: [0, 0, -1], right: [-1, 0, 0], down: [0, -1, 0]),
		CubeFaceLayout(color: .yellow, column: 1, row: 2, normal: [0, -1, 0], right: [1, 0, 0], down: [0, 0, -1]),
	]
}
