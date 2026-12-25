import Foundation

public struct QuickStatBlock: Hashable, Sendable, Codable {
	public enum StatType: String, Hashable, Sendable, Codable, CaseIterable {
		case average, single
	}

	public enum SortBy: String, Hashable, Sendable, Codable, CaseIterable {
		case best, worst, current
	}

	public var statType: StatType
	public var sortBy: SortBy
	public var session: Bool
	public var colorName: String
	public var averageCount: Int

	public init(
		_ statType: StatType,
		_ sortBy: SortBy,
		session: Bool = false,
		colorName: String = "text",
		averageCount: Int = 0
	) {
		self.statType = statType
		self.sortBy = sortBy
		self.session = session
		self.colorName = colorName
		self.averageCount = averageCount
	}

	public static let defaults = [
		QuickStatBlock(.single, .best, colorName: "green"),
		QuickStatBlock(.single, .worst, colorName: "red"),
		QuickStatBlock(.average, .current),
		QuickStatBlock(.average, .best, averageCount: 5),
		QuickStatBlock(.average, .current, averageCount: 5),
		QuickStatBlock(.average, .best, averageCount: 12),
		QuickStatBlock(.average, .current, averageCount: 12),
	]

	public static let timerDefaults = [
		QuickStatBlock(.average, .current, session: true, averageCount: 5),
		QuickStatBlock(.average, .current, session: true, averageCount: 12),
		QuickStatBlock(.average, .current, session: true, averageCount: 100),
		QuickStatBlock(.single, .best),
	]
}
