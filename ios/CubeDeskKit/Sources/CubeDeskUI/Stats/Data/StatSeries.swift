import SwiftUI

enum StatSeries: String, CaseIterable, Identifiable, Sendable {
	case single, ao5, ao12, ao100

	var id: String { rawValue }

	var averageCount: Int? {
		switch self {
		case .single: nil
		case .ao5: 5
		case .ao12: 12
		case .ao100: 100
		}
	}

	var name: String { self == .single ? "single" : rawValue }

	var spokenName: String { averageCount.map { "Average of \($0)" } ?? "Single" }

	var color: Color {
		switch self {
		case .single: Palette.white
		case .ao5: Palette.yellow
		case .ao12: Palette.orange
		case .ao100: Palette.blue
		}
	}

	var lineWidth: CGFloat {
		switch self {
		case .single, .ao5: 1
		case .ao12: 2
		case .ao100: 3.5
		}
	}

	static func averaging(_ count: Int) -> StatSeries? {
		allCases.first { $0.averageCount == count }
	}
}
