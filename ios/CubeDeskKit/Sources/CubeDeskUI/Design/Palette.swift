import SwiftUI

public enum Palette {
	public static let canvas = Color.black
	public static let surface = gray(18)
	public static let raised = gray(33)
	public static let pressed = gray(48)
	public static let line = Color.white.opacity(0.1)

	public static let text = gray(235)
	public static let secondaryText = gray(170)
	public static let tertiaryText = gray(118)
	public static let onAccent = Color.black

	public static let ready = green
	public static let waiting = orange
	public static let danger = red

	public static let green = Color(hex: CubePalette.standard.front)
	public static let orange = Color(hex: CubePalette.standard.left)
	public static let white = Color(hex: CubePalette.standard.up)
	public static let blue = Color(hex: CubePalette.standard.back)
	public static let red = Color(hex: CubePalette.standard.right)
	public static let yellow = Color(hex: CubePalette.standard.down)

	private static func gray(_ level: Double) -> Color {
		Color(red: level / 255, green: level / 255, blue: level / 255)
	}
}

public extension Color {
	init(hex: UInt32) {
		self.init(
			red: Double(hex >> 16 & 0xFF) / 255,
			green: Double(hex >> 8 & 0xFF) / 255,
			blue: Double(hex & 0xFF) / 255
		)
	}
}
