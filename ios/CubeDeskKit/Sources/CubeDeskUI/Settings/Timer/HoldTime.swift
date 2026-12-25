import CubeDeskCore

enum HoldTime {
	static let step = 0.05

	static func range(including value: Double) -> ClosedRange<Double> {
		0...max(1, value)
	}

	static func rounded(_ value: Double) -> Double {
		(value * 20).rounded() / 20
	}

	static func spoken(_ value: Double) -> String {
		"\(TimeFormat.string(value)) seconds"
	}
}
