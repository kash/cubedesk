public enum QuickStatGrid {
	public struct Span: Hashable, Sendable {
		public var columns = 1
		public var rows = 1

		var area: Int { columns * rows }
	}

	public static func spans(blockCount: Int) -> [Span] {
		guard blockCount > 0 else { return [] }
		let full = QuickStatBlock.gridColumns
		let half = full / 2
		var spans = Array(repeating: Span(), count: blockCount)
		var area = blockCount
		var index = 0

		while area < full * full {
			var span = spans[index]
			if span.columns < half {
				span.columns = half
			} else if span.rows < half {
				span.rows = half
			} else if span.columns < full {
				span.columns = full
			} else {
				span.rows = full
			}
			area += span.area - spans[index].area
			spans[index] = span
			index = (index + 1) % blockCount
		}
		return spans
	}
}
