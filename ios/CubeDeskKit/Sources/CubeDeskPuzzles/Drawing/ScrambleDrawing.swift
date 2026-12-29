import CoreGraphics

public struct ScrambleDrawing: Hashable, Sendable {
	public struct Polygon: Hashable, Sendable {
		public let points: [CGPoint]
		public let color: StickerColor
	}

	public struct Line: Hashable, Sendable {
		public let start: CGPoint
		public let end: CGPoint
	}

	public let size: CGSize
	public let polygons: [Polygon]
	public let lines: [Line]
	public let cornerRadius: CGFloat

	public static func make(
		scrambleTypeID: String,
		scramble: String,
		frontOnly: Bool = false
	) -> ScrambleDrawing? {
		guard scramble.contains(where: { !$0.isWhitespace }) else {
			return nil
		}
		return switch scrambleTypeID {
		case "222": CubeDrawing.make(size: 2, scramble: scramble, frontOnly: frontOnly)
		case "333", "333bl": CubeDrawing.make(size: 3, scramble: scramble, frontOnly: frontOnly)
		case "444": CubeDrawing.make(size: 4, scramble: scramble, frontOnly: frontOnly)
		case "555": CubeDrawing.make(size: 5, scramble: scramble, frontOnly: frontOnly)
		case "666": CubeDrawing.make(size: 6, scramble: scramble, frontOnly: frontOnly)
		case "777": CubeDrawing.make(size: 7, scramble: scramble, frontOnly: frontOnly)
		case "pyram": PyraminxDrawing.make(scramble: scramble, frontOnly: frontOnly)
		case "skewb": SkewbDrawing.make(scramble: scramble, frontOnly: frontOnly)
		case "sq1": Square1Drawing.make(scramble: scramble, frontOnly: frontOnly)
		case "minx": MegaminxDrawing.make(scramble: scramble, frontOnly: frontOnly)
		case "fto": FtoDrawing.make(scramble: scramble, frontOnly: frontOnly)
		default: nil
		}
	}
}
