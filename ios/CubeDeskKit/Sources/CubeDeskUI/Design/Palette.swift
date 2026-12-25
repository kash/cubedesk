import SwiftUI

public enum Palette {
	public static let canvas = Color.black
	public static let sheet = Color(hex: 0x151517)
	public static let card = Color(hex: 0x0B0B0C)
	public static let surface = Color.white.opacity(0.06)
	public static let raised = Color.white.opacity(0.1)
	public static let pressed = Color.white.opacity(0.16)
	public static let line = Color.white.opacity(0.1)
	public static let border = Color.white.opacity(0.16)

	public static let text = gray(0.92)
	public static let secondaryText = gray(0.62)
	public static let tertiaryText = gray(0.42)
	public static let onAccent = Color.black

	public static let ready = green
	public static let waiting = orange
	public static let danger = red
	public static let best = green

	public static let green = Color(hex: 0x2BC46A)
	public static let orange = Color(hex: 0xF26F2B)
	public static let white = gray(0.92)
	public static let blue = Color(hex: 0x4C8DFF)
	public static let red = Color(hex: 0xEF4655)
	public static let yellow = Color(hex: 0xF5C84B)

	public static let chart = Color(hex: 0x83CBB6)
	public static let series = [0x83CBB6, 0x91B6E8, 0xE8BA7C, 0xC3A0DE, 0xE69BAF, 0x87CBD5, 0xACBC8D].map { Color(hex: $0) }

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
