import SwiftUI

struct ScrambleLines: View {
	private static let smallest: CGFloat = 10
	private static let step: CGFloat = 0.94
	private static let widthPerCharacter: CGFloat = 0.6
	private static let minxRow: CGFloat = 46.5
	private static let longestRow: CGFloat = 43

	let tokens: [ScrambleToken]
	let typeID: String
	let font: TimerFont
	let largest: CGFloat
	@ScaledMetric(relativeTo: .title3) private var scale: CGFloat = 1
	@State private var width: CGFloat = 340

	var body: some View {
		ViewThatFits(in: .vertical) {
			ForEach(sizes, id: \.self) { size in
				text(size).allowsHitTesting(false)
			}
			ScrollView { text(Self.smallest) }
		}
		.frame(maxWidth: .infinity)
		.onGeometryChange(for: CGFloat.self, of: \.size.width) { width = $0 }
	}

	private var sizes: [CGFloat] {
		var start = largest * min(max(scale, 1), 1.8)
		if typeID == "minx" { start = min(start, width / (Self.widthPerCharacter * Self.longestRow)) }
		return Array(sequence(first: start) { $0 * Self.step }.prefix { $0 > Self.smallest }) + [Self.smallest]
	}

	private func text(_ size: CGFloat) -> some View {
		lines(size)
			.font(font.font(size: size, weight: .medium))
			.multilineTextAlignment(.center)
			.lineSpacing(size * (size > 15 ? 0.52 : 0.3))
			.fixedSize(horizontal: false, vertical: true)
			.frame(maxWidth: .infinity)
	}

	private func lines(_ size: CGFloat) -> Text {
		let breaks = Self.breaks(
			tokens.map(\.text), capacity: Int(width / (size * Self.widthPerCharacter)), startsRows: typeID == "minx"
		)
		return tokens.indices.reduce(Text("")) { text, index in
			let space = index == 0 ? "" : breaks.contains(index) ? "\n" : " "
			let token = Text(space + tokens[index].text).foregroundStyle(tokens[index].color)
			return Text("\(text)\(token)")
		}
	}

	static func breaks(_ tokens: [String], capacity: Int, startsRows: Bool) -> Set<Int> {
		if startsRows {
			return Set(tokens.indices.dropLast().filter { tokens[$0].hasPrefix("U") }.map { $0 + 1 })
		}
		let total = tokens.reduce(-1) { $0 + $1.count + 1 }
		guard capacity > 8, total > capacity else { return [] }
		var lineCount = (total + capacity - 1) / capacity
		while lineCount < tokens.count {
			let target = Double(total) / Double(lineCount)
			var breaks: Set<Int> = []
			var used = 0
			var longest = 0
			var line = 0
			for (index, token) in tokens.enumerated() {
				let middle = Double(used) + Double(token.count) / 2
				if index > 0, line > 0, middle > target * Double(breaks.count + 1) {
					breaks.insert(index)
					longest = max(longest, line - 1)
					line = 0
				}
				line += token.count + 1
				used += token.count + 1
			}
			longest = max(longest, line - 1)
			if longest <= capacity { return breaks }
			lineCount += 1
		}
		return []
	}
}
