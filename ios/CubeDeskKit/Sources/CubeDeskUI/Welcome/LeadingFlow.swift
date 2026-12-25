import SwiftUI

struct LeadingFlow: Layout {
	var spacing = CGSize(width: Spacing.m, height: Spacing.s)

	func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
		let rows = rows(of: subviews, width: proposal.width ?? .infinity)
		let height = rows.map(\.height).reduce(0, +) + spacing.height * CGFloat(max(rows.count - 1, 0))
		return CGSize(width: proposal.width ?? rows.map(\.width).max() ?? 0, height: height)
	}

	func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
		var y = bounds.minY
		for row in rows(of: subviews, width: bounds.width) {
			var x = bounds.minX
			for item in row.items {
				subviews[item.index].place(at: CGPoint(x: x, y: y), proposal: ProposedViewSize(item.size))
				x += item.size.width + spacing.width
			}
			y += row.height + spacing.height
		}
	}

	private struct Row {
		var items: [(index: Int, size: CGSize)] = []
		var width: CGFloat = 0
		var height: CGFloat = 0
	}

	private func rows(of subviews: Subviews, width: CGFloat) -> [Row] {
		var rows = [Row()]
		for (index, subview) in subviews.enumerated() {
			let size = subview.sizeThatFits(ProposedViewSize(width: width, height: nil))
			let current = rows[rows.count - 1]
			if !current.items.isEmpty, current.width + spacing.width + size.width > width { rows.append(Row()) }
			let last = rows.count - 1
			rows[last].width += size.width + (rows[last].items.isEmpty ? 0 : spacing.width)
			rows[last].height = max(rows[last].height, size.height)
			rows[last].items.append((index, size))
		}
		return rows
	}
}
