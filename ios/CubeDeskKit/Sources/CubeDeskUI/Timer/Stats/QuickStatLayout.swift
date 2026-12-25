import CubeDeskCore
import SwiftUI

struct QuickStatLayout: Layout {
	private static let columns = QuickStatBlock.gridColumns

	var spacing: CGFloat = 6

	func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
		proposal.replacingUnspecifiedDimensions(by: CGSize(width: 320, height: 200))
	}

	func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
		let cell = CGSize(
			width: (bounds.width + spacing) / CGFloat(Self.columns), height: (bounds.height + spacing) / CGFloat(Self.columns)
		)
		for (subview, frame) in zip(subviews, Self.frames(blockCount: subviews.count)) {
			let size = CGSize(
				width: CGFloat(frame.span.columns) * cell.width - spacing, height: CGFloat(frame.span.rows) * cell.height - spacing
			)
			subview.place(
				at: CGPoint(
					x: bounds.minX + CGFloat(frame.column) * cell.width, y: bounds.minY + CGFloat(frame.row) * cell.height
				),
				proposal: ProposedViewSize(size)
			)
		}
	}

	private struct Frame {
		let column: Int
		let row: Int
		let span: QuickStatGrid.Span
	}

	private static func frames(blockCount: Int) -> [Frame] {
		var taken: Set<Int> = []
		var position = 0
		return QuickStatGrid.spans(blockCount: blockCount).map { span in
			while !fits(span, at: position, taken: taken) { position += 1 }
			let frame = Frame(column: position % columns, row: position / columns, span: span)
			taken.formUnion(cells(of: span, at: position))
			position += span.columns
			return frame
		}
	}

	private static func fits(_ span: QuickStatGrid.Span, at position: Int, taken: Set<Int>) -> Bool {
		position % columns + span.columns <= columns && taken.isDisjoint(with: cells(of: span, at: position))
	}

	private static func cells(of span: QuickStatGrid.Span, at position: Int) -> [Int] {
		(0..<span.rows).flatMap { row in (0..<span.columns).map { position + row * columns + $0 } }
	}
}
