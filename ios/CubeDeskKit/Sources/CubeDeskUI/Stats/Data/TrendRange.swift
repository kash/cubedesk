import CubeDeskCore
import Foundation

enum TrendRange: String, CaseIterable, Identifiable, Sendable {
	case last50, last500, month, year, all

	var id: String { rawValue }

	var label: String {
		switch self {
		case .last50: "50"
		case .last500: "500"
		case .month: "Month"
		case .year: "Year"
		case .all: "All"
		}
	}

	var title: String {
		switch self {
		case .last50: "Last 50 solves"
		case .last500: "Last 500 solves"
		case .month: "Last 30 days"
		case .year: "Last 12 months"
		case .all: "All solves"
		}
	}

	func solveCount(in statistics: SolveStatistics, now: Date, calendar: Calendar) -> Int? {
		let total = statistics.solveCount
		let count =
			switch self {
			case .last50: 50
			case .last500: 500
			case .month: calendar.date(byAdding: .day, value: -30, to: now).map(statistics.solveCount(since:)) ?? 0
			case .year: calendar.date(byAdding: .year, value: -1, to: now).map(statistics.solveCount(since:)) ?? 0
			case .all: total
			}
		return self == .all || (count > 1 && count < total) ? count : nil
	}
}
