import CubeDeskCore
import SwiftUI

struct TimerLayout: Equatable {
	static let headerHeight: CGFloat = 48
	static let margin = Spacing.xl
	static let deviceRange: ClosedRange<CGFloat> = 96...210

	let size: CGSize
	let isLandscape: Bool

	init(size: CGSize, insets: EdgeInsets, input: DeviceSettings.TimerInput) {
		self.size = size
		self.input = input
		isLandscape = size.width + insets.leading + insets.trailing > size.height + insets.top + insets.bottom
	}

	let input: DeviceSettings.TimerInput

	var modulesHeight: CGFloat {
		input == .smartCube ? min(max(size.height * 0.26, 150), 200) : min(max(size.height * 0.34, 190), 270)
	}

	var modulesWidth: CGFloat {
		min(max(size.width * 0.36, 230), 330)
	}

	var keypadHeight: CGFloat {
		min(max(size.height * 0.42, 220), 300)
	}

	var resultHeight: CGFloat {
		isLandscape ? 48 : 84
	}

	var showsDeviceInCenter: Bool {
		input == .smartTimer || (input == .smartCube && !isLandscape)
	}

	func timeSize(for scrambleType: String) -> CGFloat {
		if isLandscape {
			let share: CGFloat = Self.isLong(scrambleType) || showsDeviceInCenter ? 0.24 : 0.36
			return min(size.height * share, 124)
		}
		return input == .smartCube ? 88 : 104
	}

	func scrambleHeight(for scrambleType: String, in available: CGFloat) -> CGFloat {
		let wanted: CGFloat = switch scrambleType {
		case "444", "clock", "sq1": 156
		default: Self.isLong(scrambleType) ? 260 : 124
		}
		return max(min(wanted, available), 48)
	}

	private static func isLong(_ scrambleType: String) -> Bool {
		["555", "666", "777", "minx"].contains(scrambleType)
	}
}
