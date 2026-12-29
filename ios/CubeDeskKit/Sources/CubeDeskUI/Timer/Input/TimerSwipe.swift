import CoreGraphics
import CubeDeskCore

enum TimerSwipe: CaseIterable {
	case dnf, plusTwo, clear, previous, next, delete

	static let tolerance: CGFloat = 14
	static let guideDistance: CGFloat = 28
	static let distance: CGFloat = 48
	static let deleteDistance: CGFloat = 80

	init?(_ drag: CGSize) {
		let x = drag.width
		let y = drag.height
		guard hypot(x, y) >= Self.distance else { return nil }
		if abs(x) > 2 * abs(y) {
			self = x < 0 ? .previous : .next
		} else if abs(y) > 2 * abs(x) {
			guard y < 0 || y >= Self.deleteDistance else { return nil }
			self = y < 0 ? .plusTwo : .delete
		} else if y < 0 {
			self = x < 0 ? .dnf : .clear
		} else {
			return nil
		}
	}

	var penalty: Solve.Penalty? {
		switch self {
		case .plusTwo: .plusTwo
		case .dnf: .dnf
		case .clear: Solve.Penalty.none
		default: nil
		}
	}

	var title: String {
		switch self {
		case .plusTwo: "+2"
		case .dnf: "DNF"
		case .clear: "Clear penalty"
		case .delete: "Delete solve"
		case .previous: "Previous scramble"
		case .next: "Next scramble"
		}
	}

	func feedback(rawTime: String) -> String {
		switch self {
		case .plusTwo: "\(rawTime) + 2"
		case .dnf: "DNF · \(rawTime)"
		case .clear: "Penalty cleared · \(rawTime)"
		case .delete: "Solve deleted"
		case .previous, .next: title
		}
	}

	var arrow: String {
		switch self {
		case .plusTwo: "arrow.up"
		case .dnf: "arrow.up.left"
		case .clear: "arrow.up.right"
		case .delete: "arrow.down"
		case .previous: "arrow.left"
		case .next: "arrow.right"
		}
	}
}
