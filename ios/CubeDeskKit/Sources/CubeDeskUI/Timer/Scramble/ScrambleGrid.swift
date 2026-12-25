import SwiftUI

struct ScrambleGrid: View {
	let tokens: [ScrambleToken]
	var preferredColumns: Int?
	var fixedColumns: Int?
	var largest: CGFloat = 25
	@ScaledMetric(relativeTo: .title2) private var scale: CGFloat = 1

	var body: some View {
		Canvas { context, size in
			let grid = Arrangement(
				tokens: tokens, size: size, largest: largest * min(max(scale, 1), 1.7),
				preferredColumns: preferredColumns, fixedColumns: fixedColumns
			)
			let font = Self.font(grid.fontSize)
			for (index, token) in tokens.enumerated() {
				context.draw(
					Text(token.text).font(font).foregroundStyle(token.color), at: grid.origin(of: index), anchor: .leading
				)
			}
		}
	}

	fileprivate nonisolated static let weight = UIFont.Weight.semibold

	private static func font(_ size: CGFloat) -> Font {
		.system(size: size, weight: .semibold).width(.condensed)
	}
}

extension ScrambleGrid {
	struct Arrangement {
		private static let smallest: CGFloat = 9
		private static let lineHeight: CGFloat = 1.5
		private static let gap: CGFloat = 0.5

		let fontSize: CGFloat
		let columns: Int
		private let columnWidth: CGFloat
		private let rowHeight: CGFloat
		private let top: CGFloat

		init(
			tokens: [ScrambleToken], size: CGSize, largest: CGFloat, preferredColumns: Int? = nil, fixedColumns: Int? = nil
		) {
			let widest = Self.widestToken(in: tokens)
			var fontSize = largest
			var columns = 1
			var rows = max(tokens.count, 1)
			while true {
				let fitting = max(Int((size.width + fontSize * Self.gap) / ((widest + Self.gap) * fontSize)), 1)
				columns = fixedColumns ?? min(fitting, preferredColumns ?? fitting, max(tokens.count, 1))
				rows = Self.rows(tokens.count, columns)
				let fits = CGFloat(rows) * fontSize * Self.lineHeight <= size.height && columns <= fitting
				if fits || fontSize <= Self.smallest { break }
				if preferredColumns != nil, fitting > columns, CGFloat(rows) * fontSize * Self.lineHeight > size.height {
					let more = Self.rows(tokens.count, fitting)
					if CGFloat(more) * fontSize * Self.lineHeight <= size.height {
						columns = fitting
						rows = more
						break
					}
				}
				fontSize -= 0.5
			}
			self.fontSize = fontSize
			self.columns = columns
			let natural = (widest + Self.gap) * fontSize
			let even = (size.width + fontSize * Self.gap) / CGFloat(columns)
			columnWidth = min(even, natural * 1.5)
			rowHeight = min(fontSize * 1.62, size.height / CGFloat(rows))
			top = (size.height - rowHeight * CGFloat(rows)) / 2
		}

		func origin(of index: Int) -> CGPoint {
			CGPoint(
				x: CGFloat(index % columns) * columnWidth, y: top + (CGFloat(index / columns) + 0.5) * rowHeight
			)
		}

		private static func rows(_ count: Int, _ columns: Int) -> Int {
			max((count + columns - 1) / columns, 1)
		}

		private static func widestToken(in tokens: [ScrambleToken]) -> CGFloat {
			let font = UIFont.systemFont(ofSize: 100, weight: ScrambleGrid.weight, width: .condensed)
			let widths = Set(tokens.map(\.text)).map { ($0 as NSString).size(withAttributes: [.font: font]).width }
			return max(widths.max() ?? 0, 40) / 100
		}
	}
}
