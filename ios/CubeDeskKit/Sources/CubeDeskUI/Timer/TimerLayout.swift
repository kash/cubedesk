import CubeDeskCore
import SwiftUI

struct TimerLayout: Equatable {
	static let headerHeight: CGFloat = 48
	static let margin = Spacing.xl
	static let deviceRange: ClosedRange<CGFloat> = 96...210

	private static let longScrambles: Set<String> = ["555", "666", "777", "minx"]
	private static let mediumScrambles: Set<String> = ["444", "clock", "sq1"]

	let size: CGSize
	let isLandscape: Bool
	let input: DeviceSettings.TimerInput
	let scrambleType: String

	init(size: CGSize, insets: EdgeInsets, input: DeviceSettings.TimerInput, scrambleType: String) {
		self.size = size
		self.input = input
		self.scrambleType = scrambleType
		isLandscape = size.width + insets.leading + insets.trailing > size.height + insets.top + insets.bottom
	}

	private var isShort: Bool { size.height < 640 }

	private var isLong: Bool { Self.longScrambles.contains(scrambleType) }

	var modulesHeight: CGFloat {
		if showsDeviceInCenter, input == .smartCube || isShort { return min(max(size.height * 0.26, 150), 200) }
		if isLong { return min(max(size.height * 0.3, 150), 240) }
		return min(max(size.height * 0.34, 190), 270)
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
		input != .touch && !isLandscape && !isLong
	}

	var showsDeviceAside: Bool { input != .touch && !showsDeviceInCenter }

	var tucksScrambleActions: Bool { isLandscape && isLong }

	var centerMargin: CGFloat { tucksScrambleActions ? Spacing.s : Self.margin }

	var timeSize: CGFloat {
		if isLandscape {
			return min(size.height * (isLong ? 0.24 : 0.36), 124)
		}
		if input == .smartCube { return 88 }
		return isShort && (isLong || showsDeviceInCenter) ? 76 : 104
	}

	func scrambleHeight(in available: CGFloat, textScale: CGFloat) -> CGFloat {
		let wanted: CGFloat = isLong ? 260 : Self.mediumScrambles.contains(scrambleType) ? 156 : 124
		return max(min(wanted * min(max(textScale, 1), 1.6), available), 48)
	}
}
