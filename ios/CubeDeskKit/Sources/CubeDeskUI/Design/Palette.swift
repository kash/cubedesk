import SwiftUI

public enum Palette {
	public static let canvas = Color(hex: 0x08080A)
	public static let light = Color(hex: 0x2A2C31)
	public static let sheet = Color(hex: 0x131316)
	public static let surface = Color.white.opacity(0.07)
	public static let raised = Color.white.opacity(0.1)
	public static let pressed = Color.white.opacity(0.18)
	public static let line = Color.white.opacity(0.08)

	public static let text = gray(0.96)
	public static let secondaryText = gray(0.62)
	public static let tertiaryText = gray(0.46)
	public static let onAccent = Color.black

	public static let ready = green
	public static let waiting = orange
	public static let danger = red
	public static let best = Color(hex: 0xFFD21E)

	public static let green = Color(hex: 0x2BD576)
	public static let orange = Color(hex: 0xFFA826)
	public static let white = Color.white
	public static let blue = Color(hex: 0x4C8DFF)
	public static let red = Color(hex: 0xFF4D45)
	public static let yellow = Color(hex: 0xFFD21E)

	private static func gray(_ level: Double) -> Color {
		Color(.sRGB, white: level)
	}
}

public extension Color {
	init(hex: UInt32) {
		self.init(
			.sRGB,
			red: Double(hex >> 16 & 0xFF) / 255,
			green: Double(hex >> 8 & 0xFF) / 255,
			blue: Double(hex & 0xFF) / 255
		)
	}
}
