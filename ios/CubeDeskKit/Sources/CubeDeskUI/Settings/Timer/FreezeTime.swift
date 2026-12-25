import CubeDeskCore

enum FreezeTime {
	static let step = 0.05

	static func range(including value: Double) -> ClosedRange<Double> {
		0...max(1, value)
	}

	static func rounded(_ value: Double) -> Double {
		(value * 20).rounded() / 20
	}

	static func text(_ value: Double) -> String {
		TimeFormat.duration(value, decimals: 2)
	}
}
