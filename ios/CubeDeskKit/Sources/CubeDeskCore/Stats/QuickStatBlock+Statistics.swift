extension QuickStatBlock {
	public enum Value: Hashable, Sendable {
		case single(SingleStat)
		case average(AverageStat)

		public var time: Double {
			switch self {
			case .single(let stat): stat.time
			case .average(let stat): stat.time
			}
		}
	}

	public static let averageCountPresets = [3, 5, 10, 12, 25, 50, 100, 250, 500, 1000]
	public static let averageCountRange = 3...10_000
	public static let gridColumns = 4
	public static let maximumBlocks = gridColumns * gridColumns

	public func value(in statistics: SolveStatistics) -> Value? {
		switch (statType, sortBy) {
		case (.single, .worst):
			statistics.worstSingle.map(Value.single)
		case (.single, _):
			statistics.bestSingle.map(Value.single)
		case (.average, _) where averageCount <= 0:
			statistics.overallAverage.map(Value.average)
		case (.average, .best):
			statistics.bestAverage(of: averageCount).map(Value.average)
		case (.average, .worst):
			statistics.worstAverage(of: averageCount).map(Value.average)
		case (.average, .current):
			statistics.currentAverage(of: averageCount).map(Value.average)
		}
	}

	public var shortLabel: String {
		var parts: [String] = []
		if session { parts.append("ses.") }
		if statType == .average { parts.append(averageCount == 0 ? "avg" : averageCount == 3 ? "mo3" : "ao\(averageCount)") }
		if sortBy == .best { parts.append("pb") }
		if sortBy == .worst { parts.append("worst") }
		return parts.joined(separator: " ")
	}

	public func description(eventName: String? = nil) -> String {
		var parts = [sortBy.rawValue]
		if session { parts.append("session") }
		if let eventName { parts.append(eventName) }
		if statType == .single {
			parts.append("solve")
		} else {
			parts.append(averageCount == 0 ? "average" : "\(averageCount == 3 ? "mean" : "average") of \(averageCount)")
		}
		return parts.joined(separator: " ")
	}
}
