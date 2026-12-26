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

	var title: String { averageCount.map { "Average of \($0)" } ?? "Best single" }
}
