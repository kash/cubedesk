import SwiftUI

enum StatColor {
	static let names = [
		"text", "white", "green", "red", "orange", "yellow", "blue",
		"amber", "lime", "emerald", "teal", "cyan", "sky", "indigo", "violet", "purple", "fuchsia", "pink", "rose",
		"slate", "gray", "zinc", "neutral", "stone",
	]

	private static let hexes: [String: UInt32] = [
		"slate": 0x64748B, "gray": 0x6B7280, "zinc": 0x71717A, "neutral": 0x737373, "stone": 0x78716C,
		"amber": 0xF59E0B, "lime": 0x84CC16, "emerald": 0x10B981, "teal": 0x14B8A6, "cyan": 0x06B6D4,
		"sky": 0x0EA5E9, "indigo": 0x6366F1, "violet": 0x8B5CF6, "purple": 0xA855F7, "fuchsia": 0xD946EF,
		"pink": 0xEC4899, "rose": 0xF43F5E,
	]

	static func color(_ name: String) -> Color {
		switch name {
		case "white": Palette.white
		case "green": Palette.green
		case "red": Palette.red
		case "orange": Palette.orange
		case "yellow": Palette.yellow
		case "blue": Palette.blue
		case "black", "background", "module", "button": Palette.tertiaryText
		default: hexes[name].map { Color(hex: $0) } ?? Palette.text
		}
	}
}
