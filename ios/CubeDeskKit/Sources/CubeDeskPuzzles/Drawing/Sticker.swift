import CoreGraphics

struct Sticker: Sendable {
	let center: SIMD3<Double>
	let polygon: [CGPoint]
	let color: StickerColor
	let isFront: Bool
}
