import SwiftUI

struct ScrambleLines: View {
	private static let smallest: CGFloat = 10
	private static let step: CGFloat = 0.94
	private static let widthPerCharacter: CGFloat = 0.6
	private static let longestRow: CGFloat = 43

	let tokens: [ScrambleToken]
	let typeID: String
	let font: TimerFont
	let largest: CGFloat
	var width: Binding<CGFloat>?
	@ScaledMetric(relativeTo: .title3) private var scale: CGFloat = 1
	@State private var ownWidth: CGFloat = 340
	@State private var breaks = ScrambleBreaks()

	var body: some View {
		ViewThatFits(in: .vertical) {
			ForEach(sizes, id: \.self) { size in
				line(size).allowsHitTesting(false)
			}
			ScrollView { line(Self.smallest) }
		}
		.frame(maxWidth: .infinity)
		.onGeometryChange(for: CGFloat.self, of: \.size.width) {
			if let width { width.wrappedValue = $0 } else { ownWidth = $0 }
		}
	}

	private var lineWidth: CGFloat { width?.wrappedValue ?? ownWidth }

	private var sizes: [CGFloat] {
		var start = largest * min(max(scale, 1), 1.8)
		if typeID == "minx" { start = min(start, lineWidth / (Self.widthPerCharacter * Self.longestRow)) }
		return Array(sequence(first: start) { $0 * Self.step }.prefix { $0 > Self.smallest }) + [Self.smallest]
	}

	private func line(_ size: CGFloat) -> ScrambleLine {
		ScrambleLine(
			tokens: tokens, capacity: Int(lineWidth / (size * Self.widthPerCharacter)), startsRows: typeID == "minx",
			size: size, font: font, breaks: breaks
		)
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

private struct ScrambleLine: View {
	let tokens: [ScrambleToken]
	let capacity: Int
	let startsRows: Bool
	let size: CGFloat
	let font: TimerFont
	let breaks: ScrambleBreaks

	var body: some View {
		Text(lines)
			.font(font.font(size: size, weight: .medium))
			.multilineTextAlignment(.center)
			.lineSpacing(size * (size > 15 ? 0.52 : 0.3))
			.fixedSize(horizontal: false, vertical: true)
			.frame(maxWidth: .infinity)
	}

	private var lines: AttributedString {
		let breaks = breaks.breaks(in: tokens, capacity: capacity, startsRows: startsRows)
		var lines = AttributedString()
		var run = ""
		for index in tokens.indices {
			run += index == 0 ? "" : breaks.contains(index) ? "\n" : " "
			run += tokens[index].text
			if index + 1 == tokens.count || tokens[index + 1].emphasis != tokens[index].emphasis {
				var part = AttributedString(run)
				part.foregroundColor = tokens[index].color
				lines.append(part)
				run = ""
			}
		}
		return lines
	}
}

@MainActor
private final class ScrambleBreaks {
	private var texts: [String] = []
	private var startsRows = false
	private var found: [Int: Set<Int>] = [:]

	func breaks(in tokens: [ScrambleToken], capacity: Int, startsRows: Bool) -> Set<Int> {
		if startsRows != self.startsRows || !tokens.lazy.map(\.text).elementsEqual(texts) {
			texts = tokens.map(\.text)
			self.startsRows = startsRows
			found = [:]
		}
		if let known = found[capacity] { return known }
		let breaks = ScrambleLines.breaks(texts, capacity: capacity, startsRows: startsRows)
		found[capacity] = breaks
		return breaks
	}
}
