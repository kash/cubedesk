import CubeDeskCore

struct StatRecord: Identifiable, Hashable, Sendable {
	enum Kind: Hashable, Sendable {
		case single
		case average(Int)

		var label: String {
			switch self {
			case .single: "Single"
			case .average(let count): CountText.number(count)
			}
		}

		var spokenLabel: String {
			switch self {
			case .single: "single"
			case .average(let count): "average of \(count)"
			}
		}
	}

	enum Moment: Hashable, Sendable, CaseIterable {
		case best, now, worst

		var title: String {
			switch self {
			case .best: "Best"
			case .now: "Now"
			case .worst: "Worst"
			}
		}
	}

	let kind: Kind
	let best: Double?
	let now: Double?
	let worst: Double?

	var id: Kind { kind }

	func time(_ moment: Moment) -> Double? {
		switch moment {
		case .best: best
		case .now: now
		case .worst: worst
		}
	}
}
