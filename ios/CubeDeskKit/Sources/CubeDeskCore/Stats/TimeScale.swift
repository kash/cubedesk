public enum TimeScale {
	private static let steps: [Double] = [
		0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200, 14_400, 43_200,
	]

	public static func step(for span: Double, maximumCount: Int) -> Double {
		let count = Double(max(maximumCount, 1))
		if let step = steps.first(where: { span / $0 <= count }) { return step }
		let day = 86_400.0
		return (span / count / day).rounded(.up) * day
	}

	static func step(for span: Double, maximumCount: Int, multipleOf unit: Double) -> Double {
		let count = Double(max(maximumCount, 1))
		let divides = { (step: Double) in abs((step / unit).rounded() - step / unit) < 1e-6 }
		return steps.first { span / $0 <= count && divides($0) } ?? max((span / count / unit).rounded(.up), 1) * unit
	}

	public static func ticks(from low: Double, to high: Double, maximumCount: Int) -> [Double] {
		let step = step(for: high - low, maximumCount: maximumCount)
		return Array(stride(from: (low / step).rounded(.up) * step, through: high, by: step))
	}

	public static func decimals(for step: Double) -> Int {
		if step >= 1 { return 0 }
		return step >= 0.1 ? 1 : 2
	}
}
