import SwiftUI

struct LineVector: VectorArithmetic, Sendable {
	static let resolution = 160
	static let zero = LineVector(start: 0, end: 0, heights: [])

	var start: Double
	var end: Double
	var heights: [Double]

	init(start: Double, end: Double, heights: [Double]) {
		self.start = start
		self.end = end
		self.heights = heights
	}

	init(points: [CGPoint]) {
		guard let first = points.first, let last = points.last else {
			self = .zero
			return
		}
		start = first.x
		end = last.x
		heights = []
		heights.reserveCapacity(Self.resolution)
		var next = 1
		for index in 0..<Self.resolution {
			let x = start + (end - start) * Double(index) / Double(Self.resolution - 1)
			while next < points.count - 1, points[next].x < x { next += 1 }
			guard next < points.count else {
				heights.append(last.y)
				continue
			}
			let (from, to) = (points[next - 1], points[next])
			let progress = to.x > from.x ? min(max((x - from.x) / (to.x - from.x), 0), 1) : 1
			heights.append(from.y + (to.y - from.y) * progress)
		}
	}

	static func + (first: LineVector, second: LineVector) -> LineVector { first.merged(with: second, +) }

	static func - (first: LineVector, second: LineVector) -> LineVector { first.merged(with: second, -) }

	mutating func scale(by factor: Double) {
		start *= factor
		end *= factor
		for index in heights.indices { heights[index] *= factor }
	}

	var magnitudeSquared: Double {
		heights.reduce(start * start + end * end) { $0 + $1 * $1 }
	}

	private func merged(with other: LineVector, _ combine: (Double, Double) -> Double) -> LineVector {
		let count = max(heights.count, other.heights.count)
		let merged = (0..<count).map { index in
			combine(index < heights.count ? heights[index] : 0, index < other.heights.count ? other.heights[index] : 0)
		}
		return LineVector(start: combine(start, other.start), end: combine(end, other.end), heights: merged)
	}
}
