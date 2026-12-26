import Foundation

enum ServerDate {
	static func parse(_ text: String) -> Date? {
		parseFixedWidth(text) ?? (try? Date(text, strategy: .iso8601))
	}

	private static func parseFixedWidth(_ text: String) -> Date? {
		var text = text
		return text.withUTF8 { bytes in
			guard bytes.count == 24, bytes[10] == UInt8(ascii: "T"), bytes[19] == UInt8(ascii: "."),
				bytes[23] == UInt8(ascii: "Z")
			else { return nil }

			var isValid = true
			func number(_ start: Int, _ length: Int) -> Int {
				var value = 0
				for index in start..<start + length {
					let digit = Int(bytes[index]) - 48
					if digit < 0 || digit > 9 { isValid = false }
					value = value * 10 + digit
				}
				return value
			}

			let month = number(5, 2)
			let year = number(0, 4) - (month <= 2 ? 1 : 0)
			let shiftedMonth = (month + 9) % 12
			let dayOfYear = (153 * shiftedMonth + 2) / 5 + number(8, 2) - 1
			let days = year * 365 + year / 4 - year / 100 + year / 400 + dayOfYear - 719_468
			let seconds = days * 86_400 + number(11, 2) * 3600 + number(14, 2) * 60 + number(17, 2)
			let milliseconds = seconds * 1000 + number(20, 3)
			return isValid ? Date(milliseconds: Int64(milliseconds)) : nil
		}
	}
}

extension Date {
	init(milliseconds: Int64) {
		self.init(timeIntervalSince1970: Double(milliseconds) / 1000)
	}

	var milliseconds: Int64 {
		Int64((timeIntervalSince1970 * 1000).rounded())
	}
}
