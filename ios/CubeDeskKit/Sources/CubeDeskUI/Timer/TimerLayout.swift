import CubeDeskCore
import SwiftUI

@MainActor
struct TimerLayout: Equatable {
	private static let sideColumn: CGFloat = 204
	private static let statColumn: CGFloat = 96
	private static let captionHeight: CGFloat = 26

	let size: CGSize
	let isLandscape: Bool
	let isFocused: Bool
	let usesKeypad: Bool
	let input: DeviceSettings.TimerInput
	let scrambleType: String
	let moveCount: Int
	private let proportions: CGSize

	init(size: CGSize, insets: EdgeInsets, model: TimerModel) {
		self.size = size
		isFocused = model.settings.focusMode
		usesKeypad = model.usesKeypad
		input = model.input
		scrambleType = model.scramble.typeID
		moveCount = Self.moveCounts[model.scramble.typeID] ?? 20
		let proportions = TimeProportions.of(model.font)
		self.proportions = CGSize(width: proportions.widthPerPoint, height: proportions.capHeightPerPoint)
		isLandscape = size.width + insets.leading + insets.trailing > size.height + insets.top + insets.bottom
	}

	private static let moveCounts = ["222": 10, "444": 46, "555": 60, "666": 80, "777": 100, "minx": 77, "clock": 15, "sq1": 26]

	private var isLong: Bool { moveCount > 50 }
	private var isShort: Bool { size.height < 620 }

	var deviceHeight: CGFloat { isLandscape ? min(size.height * 0.42, 188) : min(max(size.height * 0.29, 150), 216) }

	var showsDevice: Bool { input != .touch }
	var showsDrawing: Bool { ScramblePuzzle.supports(scrambleType) && !isLong && !isFocused && !showsDevice && !usesKeypad }
	var showsDrawingBesideScramble: Bool { showsDrawing && (!isLandscape || size.height > 300) }
	var showsStats: Bool { !isFocused && !usesKeypad }
	var showsTrace: Bool { showsStats && !isLandscape && !isShort && !showsDevice }

	var drawingSize: CGFloat {
		if isLandscape { return min(max(size.height * 0.34, 96), 130) }
		return moveCount > 30 ? 128 : min(size.width * 0.37, 156)
	}

	var scrambleColumns: Int? {
		if isLandscape { return moveCount > 30 ? nil : 4 }
		guard moveCount <= 30 else { return nil }
		return showsDrawingBesideScramble ? 4 : 7
	}

	var scrambleHeight: CGFloat {
		if isLong { return min(size.height * 0.4, moveCount > 90 ? 290 : 250) }
		if moveCount > 30 { return min(size.height * 0.34, showsDrawingBesideScramble ? 236 : 170) }
		return showsDrawingBesideScramble ? min(size.height * 0.27, 190) : 122
	}

	var stripHeight: CGFloat {
		showsTrace ? 146 : 72
	}

	var keypadHeight: CGFloat {
		min(max(size.height * 0.44, 230), 316)
	}

	var sideWidth: CGFloat {
		isLong || moveCount > 30 ? 264 : Self.sideColumn
	}

	var statWidth: CGFloat { showsStats ? Self.statColumn : usesKeypad ? 250 : 0 }

	var actionsHeight: CGFloat { usesKeypad ? 0 : ControlHeight.regular + Spacing.l }

	var captionHeight: CGFloat { Self.captionHeight }

	var restingFontSize: CGFloat {
		let width = isLandscape ? size.width - sideWidth - statWidth - Spacing.xl * 2 : size.width - Spacing.margin * 2
		let taken = ControlHeight.header + scrambleHeight + stripAllowance + deviceAllowance + captionHeight + actionsHeight
		let height = isLandscape ? size.height - captionHeight - actionsHeight - Spacing.xl : size.height - taken - (usesKeypad ? 60 : 28)
		return max(min(width / proportions.width, height / proportions.height, 320), 60)
	}

	var activeFontSize: CGFloat {
		min((size.width - 36) / proportions.width, size.height * 0.86 / proportions.height)
	}

	func capHeight(_ fontSize: CGFloat) -> CGFloat { fontSize * proportions.height }

	private var stripAllowance: CGFloat { usesKeypad ? keypadHeight : showsStats ? stripHeight : 0 }

	private var deviceAllowance: CGFloat { showsDevice ? deviceHeight : 0 }
}
