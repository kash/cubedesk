import Foundation

struct JSONArrayReader<Element: Decodable & Sendable>: Sendable {
	private let data: Data
	private var position: Int
	private var isFinished = false

	init(_ data: Data) throws {
		self.data = data
		guard let start = data.firstIndex(of: UInt8(ascii: "[")) else {
			throw APIError.unavailable(status: 200)
		}
		position = start + 1
	}

	mutating func next(_ count: Int) throws -> [Element]? {
		if isFinished { return nil }
		let start = position
		let end = data.withUnsafeBytes { bytes in
			Self.endOfElements(in: bytes.bindMemory(to: UInt8.self), from: start - data.startIndex, count: count)
		}
		guard let end else { throw APIError.unavailable(status: 200) }

		var chunk = Data([UInt8(ascii: "[")])
		chunk.append(data[start..<data.startIndex + end])
		chunk.append(UInt8(ascii: "]"))
		position = data.startIndex + end + 1
		isFinished = data[position - 1] == UInt8(ascii: "]")

		do {
			let elements = try JSONDecoder().decode([Element].self, from: chunk)
			return elements.isEmpty ? nil : elements
		} catch {
			throw APIError.unavailable(status: 200)
		}
	}

	private static func endOfElements(in bytes: UnsafeBufferPointer<UInt8>, from start: Int, count: Int) -> Int? {
		guard start < bytes.count else { return nil }
		var depth = 0
		var remaining = count
		var isInString = false
		var index = start
		while index < bytes.count {
			let byte = bytes[index]
			if isInString {
				if byte == UInt8(ascii: "\\") {
					index += 1
				} else if byte == UInt8(ascii: "\"") {
					isInString = false
				}
			} else {
				switch byte {
				case UInt8(ascii: "\""):
					isInString = true
				case UInt8(ascii: "{"), UInt8(ascii: "["):
					depth += 1
				case UInt8(ascii: "}"):
					depth -= 1
				case UInt8(ascii: "]"):
					if depth == 0 { return index }
					depth -= 1
				case UInt8(ascii: ",") where depth == 0:
					remaining -= 1
					if remaining == 0 { return index }
				default:
					break
				}
			}
			index += 1
		}
		return nil
	}
}
