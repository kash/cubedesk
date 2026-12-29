import CubeDeskPuzzles
import Foundation

enum SmartCubeFamily: Sendable {
	case giiker, gan, particula, moyu32, moyuMHC, qiyi

	static let qiyiPrefixes = ["QY-QYSC", "XMD-TornadoV4-i"]

	init?(name: String) {
		if ["Gi", "Mi Smart Magic Cube", "Hi-"].contains(where: name.hasPrefix) {
			self = .giiker
		} else if name.lowercased().hasPrefix("gan") || name.hasPrefix("MG") || name.hasPrefix("AiCube") {
			self = .gan
		} else if name.hasPrefix("GoCube") || name.hasPrefix("Rubiks") {
			self = .particula
		} else if name.hasPrefix("WCU_MY3") {
			self = .moyu32
		} else if name.hasPrefix("MHC") {
			self = .moyuMHC
		} else if Self.qiyiPrefixes.contains(where: name.hasPrefix) {
			self = .qiyi
		} else {
			return nil
		}
	}

	func brand(name: String) -> String {
		switch self {
		case .giiker: name.hasPrefix("Mi ") ? "Xiaomi" : "Giiker"
		case .gan: name.hasPrefix("AiCube") ? "MoYu" : "GAN"
		case .particula: name.hasPrefix("Rubiks") ? "Rubik's Connected" : "GoCube"
		case .moyu32, .moyuMHC: "MoYu"
		case .qiyi: "QiYi"
		}
	}

	func puzzle(name: String) -> SmartPuzzle {
		self == .gan && Self.isGan2x2(name) ? .cube2x2 : .cube3x3
	}

	var usesMACAddress: Bool {
		switch self {
		case .gan, .moyu32, .qiyi: true
		case .giiker, .particula, .moyuMHC: false
		}
	}

	func advertisedAddress(manufacturerData: [UInt8]) -> MACAddress? {
		switch self {
		case .gan: MACAddress(manufacturerData: manufacturerData, payloadLimit: 9)
		case .moyu32: MACAddress(manufacturerData: manufacturerData, payloadLimit: nil)
		case .qiyi: MACAddress(manufacturerData: manufacturerData, payloadLimit: 6)
		case .giiker, .particula, .moyuMHC: nil
		}
	}

	func likelyAddresses(name: String) -> [MACAddress] {
		let prefixes: [String]
		switch self {
		case .moyu32:
			guard let match = name.wholeMatch(of: /WCU_MY3(\d)_[0-9A-F]{4}/) else { return [] }
			let variants = match.1 == "3" ? ["02", "01", "00"] : ["02", "00", "01"]
			prefixes = variants.map { "CF:30:16:\($0)" }
		case .qiyi:
			guard
				let match = name.wholeMatch(of: /(QY-QYSC-A|QY-QYSC-S|XMD-TornadoV4-i)-[0-9A-Fa-f]{4}/)
			else { return [] }
			prefixes = switch match.1 {
			case "QY-QYSC-A": ["CC:A2:00:00"]
			case "QY-QYSC-S": ["CC:A3:00:00", "CC:A3:00:01"]
			default: ["CC:A6:00:00"]
			}
		case .giiker, .gan, .particula, .moyuMHC:
			return []
		}
		return prefixes.compactMap { MACAddress($0 + name.suffix(4)) }
	}

	static func isGan2x2(_ name: String) -> Bool {
		let name = name.lowercased()
		return name.hasPrefix("gan251ui") || name.hasPrefix("ganic251")
	}
}
