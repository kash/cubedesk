import Foundation
import simd

struct StickerTurns: Sendable {
	private let destinations: [Int]
	private let order: Int

	init(stickers: [Sticker], axis: SIMD3<Double>, threshold: Double, order: Int) {
		let axis = simd_normalize(axis)
		let rotation = simd_quatd(angle: -2 * .pi / Double(order), axis: axis)
		self.order = order
		destinations = stickers.indices.map { index in
			let center = stickers[index].center
			guard simd_dot(center, axis) > threshold else {
				return index
			}
			let moved = rotation.act(center)
			return stickers.indices.min {
				simd_distance_squared(moved, stickers[$0].center) < simd_distance_squared(moved, stickers[$1].center)
			} ?? index
		}
	}

	func apply(_ turns: Int, to colors: inout [StickerColor]) {
		for _ in 0..<(turns % order) {
			let previous = colors
			for (source, destination) in destinations.enumerated() {
				colors[destination] = previous[source]
			}
		}
	}
}
