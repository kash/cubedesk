import CubeDeskCore
import SwiftUI

struct TimerLayout: Equatable {
	private static let longScrambles: Set<String> = ["555", "666", "777", "minx"]

	let size: CGSize
	let focusOffsetX: CGFloat
	let focusTimeY: CGFloat
	let trailingInset: CGFloat
	let isCompactLandscape: Bool
	let isExpanded: Bool
	let scrambleType: String
	let showsDevice: Bool

	init(
		frame: CGRect, insets: EdgeInsets, scrambleType: String, showsDevice: Bool,
		automaticLayout: DeviceSettings.TimerLayout?
	) {
		size = frame.size
		let screenHeight = frame.height + insets.top + insets.bottom
		focusOffsetX = automaticLayout == nil ? 0 : (insets.trailing - insets.leading) / 2
		focusTimeY = frame.minY - insets.top + screenHeight * 0.48
		trailingInset = insets.trailing
		self.showsDevice = showsDevice
		self.scrambleType = scrambleType
		isExpanded = automaticLayout == .landscape
		isCompactLandscape = automaticLayout == nil && frame.width + insets.leading + insets.trailing > screenHeight
	}

	private var isLong: Bool { Self.longScrambles.contains(scrambleType) }

	private var isShort: Bool { size.height < 640 }

	var usesColumns: Bool { isCompactLandscape || isExpanded }

	var timeSize: CGFloat {
		if isExpanded { return 84 }
		if isCompactLandscape { return showsDevice ? 60 : min(size.height * 0.24, 84) }
		return isShort ? 64 : 76
	}

	var timeHeight: CGFloat { timeSize * 0.98 }

	var panelHeight: CGFloat {
		let share = showsDevice ? 0.18 : isLong ? 0.21 : 0.23
		return min(max(size.height * share, showsDevice ? 124 : 136), 184)
	}

	var panelWidth: CGFloat {
		min(max(size.width * 0.38, 240), 340)
	}

	var keypadHeight: CGFloat {
		min(max(size.height * 0.4, 220), 296)
	}

	var deviceHeight: CGFloat {
		isCompactLandscape ? 52 : min(max(size.height * 0.2, 96), 150)
	}

	var scrambleSize: CGFloat { isLong || isCompactLandscape ? 16 : 19 }
}
