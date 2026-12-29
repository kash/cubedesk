import SwiftUI

struct TrainerStickerLayout {
	struct Tile {
		let path: Path
		let slot: Int?
	}

	let tiles: [Tile]
	private let cell: CGFloat

	init(size: Int, threeD: Bool) {
		cell = 1 / CGFloat(size + 1)
		tiles = threeD ? Self.isometric(size) : Self.lastLayer(size)
	}

	private static func lastLayer(_ size: Int) -> [Tile] {
		let cell = 1 / CGFloat(size + 1)
		let gap = cell * 0.065
		let last = size + 1
		func origin(_ i: Int) -> CGFloat { max(0, (CGFloat(i) - 0.5) * cell) }
		func length(_ i: Int) -> CGFloat { i == 0 || i == last ? cell / 2 : cell }
		func slot(_ i: Int) -> Int { i == 1 ? 0 : i == size ? 2 : 1 }
		var tiles: [Tile] = []
		for row in 0...last {
			for column in 0...last {
				let side: Int?
				switch (row, column) {
				case (0, 0), (0, last), (last, 0), (last, last): continue
				case (0, _): side = slot(column)
				case (_, last): side = 2 + slot(row)
				case (last, _): side = 6 - slot(column)
				case (_, 0): side = (8 - slot(row)) % 8
				default: side = nil
				}
				let rect = CGRect(x: origin(column), y: origin(row), width: length(column), height: length(row))
				let path = Path(roundedRect: rect.insetBy(dx: gap, dy: gap), cornerRadius: cell * 0.15)
				tiles.append(Tile(path: path, slot: side))
			}
		}
		return tiles
	}

	private static func isometric(_ size: Int) -> [Tile] {
		let width = sqrt(CGFloat(3)) / 4
		let transforms = [
			CGAffineTransform(a: width, b: 0.25, c: 0, d: 0.5, tx: 0.5 - width, ty: 0.25),
			CGAffineTransform(a: width, b: 0.25, c: -width, d: 0.25, tx: 0.5, ty: 0),
			CGAffineTransform(a: width, b: -0.25, c: 0, d: 0.5, tx: 0.5, ty: 0.5),
		]
		let cell = 1 / CGFloat(size)
		let gap = cell * 0.05
		return transforms.flatMap { transform in
			(0..<(size * size)).map { i in
				let x = CGFloat(i % size) * cell
				let y = CGFloat(i / size) * cell
				let rect = CGRect(x: x, y: y, width: cell, height: cell).insetBy(dx: gap, dy: gap)
				let path = Path(roundedRect: rect, cornerRadius: cell * 0.12).applying(transform)
				return Tile(path: path, slot: nil)
			}
		}
	}

	func drawArrows(_ permutation: [Int], in context: inout GraphicsContext) {
		let far = 1 - cell
		let centers: [CGPoint] = [
			.init(x: cell, y: cell), .init(x: 0.5, y: cell), .init(x: far, y: cell), .init(x: far, y: 0.5),
			.init(x: far, y: far), .init(x: 0.5, y: far), .init(x: cell, y: far), .init(x: cell, y: 0.5),
		]
		for (slot, home) in permutation.enumerated() where slot != home {
			let both = permutation[home] == slot
			if both && slot > home { continue }
			let start = centers[slot]
			let dx = centers[home].x - start.x
			let dy = centers[home].y - start.y
			let distance = hypot(dx, dy)
			var arrow = context
			arrow.translateBy(x: start.x, y: start.y)
			arrow.rotate(by: .radians(atan2(dy, dx)))
			let inset = cell * 0.1
			let head = cell * 0.34
			let color = GraphicsContext.Shading.color(Palette.chart)
			var shaft = Path()
			shaft.move(to: CGPoint(x: inset + (both ? head : 0), y: 0))
			shaft.addLine(to: CGPoint(x: distance - inset - head, y: 0))
			arrow.stroke(shaft, with: color, style: StrokeStyle(lineWidth: cell * 0.135, lineCap: .round))
			func tip(_ x: CGFloat, _ length: CGFloat) {
				let base = x - length
				var triangle = Path()
				triangle.addLines([CGPoint(x: x, y: 0), CGPoint(x: base, y: head / 2), CGPoint(x: base, y: -head / 2)])
				triangle.closeSubpath()
				arrow.fill(triangle, with: color)
				arrow.stroke(triangle, with: color, style: StrokeStyle(lineWidth: cell * 0.04, lineJoin: .round))
			}
			tip(distance - inset, head)
			if both { tip(inset, -head) }
		}
	}
}
