import CubeDeskCore
import SwiftUI

struct TimerLayout: Equatable {
	private static let longScrambles: Set<String> = ["555", "666", "777", "minx"]

	let size: CGSize
	let isLandscape: Bool
	let scrambleType: String
	let showsDevice: Bool

	init(size: CGSize, insets: EdgeInsets, scrambleType: String, showsDevice: Bool) {
		self.size = size
		self.showsDevice = showsDevice
		self.scrambleType = scrambleType
		isLandscape = size.width + insets.leading + insets.trailing > size.height + insets.top + insets.bottom
	}

	private var isLong: Bool { Self.longScrambles.contains(scrambleType) }

	private var isShort: Bool { size.height < 640 }

	var timeSize: CGFloat {
		if isLandscape { return min(size.height * 0.24, 84) }
		return isShort ? 64 : 76
	}

	var timeHeight: CGFloat { timeSize * 0.98 }

	var panelHeight: CGFloat {
		let share = showsDevice ? 0.25 : isLong ? 0.32 : 0.42
		return min(max(size.height * share, showsDevice ? 132 : 180), 320)
	}

	var panelWidth: CGFloat {
		min(max(size.width * 0.38, 240), 340)
	}

	var keypadHeight: CGFloat {
		min(max(size.height * 0.4, 220), 296)
	}

	var deviceHeight: CGFloat {
		isLandscape ? min(size.height * 0.3, 120) : min(max(size.height * 0.2, 96), 150)
	}

	var scrambleSize: CGFloat { isLong || isLandscape ? 16 : 19 }
}
