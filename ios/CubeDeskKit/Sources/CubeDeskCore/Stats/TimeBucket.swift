public struct TimeBucket: Identifiable, Hashable, Sendable {
	public let index: Int
	public let low: Double
	public let high: Double
	public let count: Int
	public let label: String

	public var id: Int { index }
}
