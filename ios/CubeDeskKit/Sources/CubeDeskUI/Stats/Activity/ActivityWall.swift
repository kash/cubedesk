import CubeDeskCore
import SwiftUI

struct ActivityWall: View {
	private static let opacities = [0, 0.25, 0.45, 0.7, 1]

	let year: ActivityYear
	let rows: Int
	let scrubber: Scrubber

	private var columns: Int { max(1, (year.weekCount + rows - 1) / rows) }

	var body: some View {
		WallLayout(columns: columns, rows: rows) {
			GeometryReader { geometry in
				let grid = WallGrid(
					columns: columns, pitch: geometry.size.width / CGFloat(columns), blankDays: year.leadingBlankDays
				)
				Canvas { context, _ in draw(in: &context, grid: grid) }
					.scrubs(scrubber) { location in
						let index = grid.dayIndex(at: location)
						return year.activity.days.indices.contains(index) ? index : nil
					}
			}
		}
		.accessibilityElement(children: .ignore)
		.accessibilityLabel("Solves by month")
		.accessibilityChildren {
			ForEach(year.months) { month in
				Text(month.start.formatted(.dateTime.month(.wide).year()))
					.accessibilityValue(month.activity.summary)
			}
		}
	}

	private func draw(in context: inout GraphicsContext, grid: WallGrid) {
		for (index, level) in year.levels.enumerated() {
			let cell = grid.frame(ofDay: index)
			context.fill(
				Path(roundedRect: cell, cornerRadius: cell.width * 0.24),
				with: .color(level == 0 ? Palette.surface : Palette.chart.opacity(Self.opacities[level]))
			)
		}
		if let selected = scrubber.index, year.levels.indices.contains(selected) {
			let cell = grid.frame(ofDay: selected).insetBy(dx: -2.5, dy: -2.5)
			context.stroke(
				Path(roundedRect: cell, cornerRadius: cell.width * 0.28), with: .color(Palette.white), lineWidth: 1.5
			)
		}
		for (index, month) in year.months.enumerated() {
			let next = year.months.indices.contains(index + 1) ? year.months[index + 1].firstWeek : year.weekCount
			if index == 0, next - month.firstWeek < 3 { continue }
			let label = Text(month.start.formatted(.dateTime.month(.abbreviated)))
				.font(.system(size: 11))
				.foregroundStyle(Palette.secondaryText)
			context.draw(label, at: grid.labelPosition(ofWeek: month.firstWeek), anchor: .topLeading)
		}
	}
}

private struct WallGrid {
	static let labelHeight: CGFloat = 20
	static let rowSpacing: CGFloat = 14

	let columns: Int
	let pitch: CGFloat
	let blankDays: Int

	private var rowHeight: CGFloat { pitch * 7 + Self.labelHeight + Self.rowSpacing }

	func frame(ofDay index: Int) -> CGRect {
		let position = index + blankDays
		let week = position / 7
		let gap = max(1.5, pitch * 0.18)
		return CGRect(
			x: CGFloat(week % columns) * pitch,
			y: CGFloat(week / columns) * rowHeight + Self.labelHeight + CGFloat(position % 7) * pitch,
			width: pitch - gap,
			height: pitch - gap
		)
	}

	func labelPosition(ofWeek week: Int) -> CGPoint {
		CGPoint(x: CGFloat(week % columns) * pitch, y: CGFloat(week / columns) * rowHeight)
	}

	func dayIndex(at location: CGPoint) -> Int {
		let row = max(0, Int(location.y / rowHeight))
		let weekday = Int((location.y - CGFloat(row) * rowHeight - Self.labelHeight) / pitch)
		let column = min(max(Int(location.x / pitch), 0), columns - 1)
		return (row * columns + column) * 7 + min(max(weekday, 0), 6) - blankDays
	}
}

private struct WallLayout: Layout {
	let columns: Int
	let rows: Int

	func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
		let width = proposal.replacingUnspecifiedDimensions().width
		let row = width / CGFloat(columns) * 7 + WallGrid.labelHeight
		return CGSize(width: width, height: row * CGFloat(rows) + WallGrid.rowSpacing * CGFloat(rows - 1))
	}

	func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
		for subview in subviews { subview.place(at: bounds.origin, proposal: ProposedViewSize(bounds.size)) }
	}
}
