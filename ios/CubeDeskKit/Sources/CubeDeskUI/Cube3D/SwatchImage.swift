import CoreGraphics

enum SwatchImage {
	static func make(_ colors: [UInt32]) -> CGImage? {
		var pixels: [UInt8] = []
		for color in colors {
			pixels += [UInt8(color >> 16 & 0xFF), UInt8(color >> 8 & 0xFF), UInt8(color & 0xFF), 255]
		}
		guard let space = CGColorSpace(name: CGColorSpace.sRGB) else { return nil }
		let width = colors.count
		return pixels.withUnsafeMutableBytes { bytes in
			CGContext(
				data: bytes.baseAddress,
				width: width,
				height: 1,
				bitsPerComponent: 8,
				bytesPerRow: width * 4,
				space: space,
				bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
			)?.makeImage()
		}
	}
}
