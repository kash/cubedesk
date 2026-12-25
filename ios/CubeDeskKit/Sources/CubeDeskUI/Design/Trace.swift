import SwiftUI

public struct Trace: View {
	public struct Style: Sendable {
		public var lineWidth: CGFloat
		public var dotSize: CGFloat
		public var headSize: CGFloat
		public var fades: Bool

		public init(lineWidth: CGFloat = 1.5, dotSize: CGFloat = 4, headSize: CGFloat = 9, fades: Bool = true) {
			self.lineWidth = lineWidth
			self.dotSize = dotSize
			self.headSize = headSize
			self.fades = fades
		}

		public static let mini = Style(dotSize: 0, headSize: 0, fades: false)
	}

	private let times: [Double?]
	private let capacity: Int
	private let style: Style

	public init(times: [Double?], capacity: Int? = nil, style: Style = Style()) {
		self.times = times
		self.capacity = max(capacity ?? times.count, 2)
		self.style = style
	}

	public var body: some View {
		Canvas { context, size in draw(in: &context, size: size) }
			.accessibilityHidden(true)
	}

	private func draw(in context: inout GraphicsContext, size: CGSize) {
		let known = times.compactMap(\.self)
		guard let low = known.min(), let high = known.max() else { return }
		let inset = max(style.headSize, style.dotSize, style.lineWidth) / 2 + 1
		let span = max(high - low, 0.01)
		let step = (size.width - inset) / CGFloat(capacity - 1)
		let start = capacity - times.count
		let points: [CGPoint?] = times.enumerated().map { index, time in
			time.map { time in
				CGPoint(
					x: CGFloat(start + index) * step,
					y: high == low ? size.height / 2 : inset + (size.height - inset * 2) * CGFloat((high - time) / span)
				)
			}
		}
		var line = Path()
		var isDrawing = false
		for point in points {
			guard let point else {
				isDrawing = false
				continue
			}
			if isDrawing { line.addLine(to: point) } else { line.move(to: point) }
			isDrawing = true
		}
		let strong = Palette.white.opacity(0.52)
		let shading: GraphicsContext.Shading = style.fades
			? .linearGradient(
				Gradient(colors: [Palette.white.opacity(0.08), strong]),
				startPoint: .zero, endPoint: CGPoint(x: size.width, y: 0)
			)
			: .color(strong)
		context.stroke(
			line, with: shading, style: StrokeStyle(lineWidth: style.lineWidth, lineCap: .round, lineJoin: .round)
		)
		for (index, point) in points.enumerated() {
			guard let point else { continue }
			let isHead = index == points.count - 1
			let diameter = isHead ? style.headSize : style.dotSize
			guard diameter > 0 else { continue }
			let strength = style.fades ? 0.12 + 0.42 * Double(point.x / size.width) : 0.5
			let dot = CGRect(x: point.x - diameter / 2, y: point.y - diameter / 2, width: diameter, height: diameter)
			context.fill(Path(ellipseIn: dot), with: .color(Palette.white.opacity(isHead ? 1 : strength)))
		}
	}
}
