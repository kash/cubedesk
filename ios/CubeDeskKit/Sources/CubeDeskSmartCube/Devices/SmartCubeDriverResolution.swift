enum SmartCubeDriverResolution {
	case tracked(any SmartCubeDriver)
	case untracked(any SmartCubeDriver)
	case encrypted(@Sendable (MACAddress) -> any SmartCubeDriver)

	private struct EncryptedLayout {
		let service: String
		let command: String
		let state: String
	}

	private static let ganGen2 = EncryptedLayout(
		service: "6e400001-b5a3-f393-e0a9-e50e24dc4179",
		command: "28be4a4a-cd67-11e9-a32f-2a2ae2dbcce4",
		state: "28be4cb6-cd67-11e9-a32f-2a2ae2dbcce4"
	)
	private static let ganGen3 = EncryptedLayout(
		service: "8653000a-43e6-47b7-9cb0-5fc21d4ae340",
		command: "8653000c-43e6-47b7-9cb0-5fc21d4ae340",
		state: "8653000b-43e6-47b7-9cb0-5fc21d4ae340"
	)
	private static let ganGen4 = EncryptedLayout(
		service: "00000010-0000-fff7-fff6-fff5fff4fff0",
		command: GATTCharacteristic.fullID("fff5"),
		state: GATTCharacteristic.fullID("fff6")
	)
	private static let moyu32 = EncryptedLayout(
		service: "0783b03e-7735-b5a0-1760-a305d2795cb0",
		command: "0783b03e-7735-b5a0-1760-a305d2795cb2",
		state: "0783b03e-7735-b5a0-1760-a305d2795cb1"
	)
	private static let qiyi = EncryptedLayout(
		service: GATTCharacteristic.fullID("fff0"),
		command: GATTCharacteristic.fullID("fff6"),
		state: GATTCharacteristic.fullID("fff6")
	)

	init?(family: SmartCubeFamily, name: String, services: Set<String>) {
		switch family {
		case .giiker where services.contains(GiikerDriver.service):
			self = .untracked(GiikerDriver())
		case .particula where services.contains(ParticulaDriver.service):
			self = .untracked(ParticulaDriver())
		case .moyuMHC where services.contains(MoYuMHCDriver.service):
			self = .tracked(MoYuMHCDriver())
		case .moyu32 where services.contains(Self.moyu32.service):
			self = Self.encrypted(
				Self.moyu32, key: .moyu32, messageProtocol: MoYu32Protocol(), batteryInterval: .seconds(60)
			)
		case .qiyi where services.contains(Self.qiyi.service):
			self = .encrypted { address in
				Self.driver(
					Self.qiyi, cipher: QiYiCipher(), messageProtocol: QiYiProtocol(address: address)
				)
			}
		case .gan where services.contains(Self.ganGen2.service):
			self = Self.encrypted(
				Self.ganGen2,
				key: name.hasPrefix("AiCube") ? .moyuAI2023 : .gan,
				messageProtocol: GanGen2Protocol()
			)
		case .gan where services.contains(Self.ganGen3.service):
			self = Self.encrypted(Self.ganGen3, key: .gan, messageProtocol: GanGen3Protocol())
		case .gan where services.contains(Self.ganGen4.service):
			let is2x2 = SmartCubeFamily.isGan2x2(name)
			self = Self.encrypted(
				Self.ganGen4,
				key: is2x2 ? .gan2x2 : .gan,
				messageProtocol: GanGen4Protocol(cornersOnly: is2x2)
			)
		case .gan where services.isSuperset(of: [GanGen1Driver.service, GanGen1Driver.deviceInfoService]):
			self = .tracked(GanGen1Driver())
		case .giiker, .gan, .particula, .moyu32, .moyuMHC, .qiyi:
			return nil
		}
	}

	private static func encrypted(
		_ layout: EncryptedLayout,
		key: EncryptionKey,
		messageProtocol: any CubeMessageProtocol,
		batteryInterval: Duration? = nil
	) -> SmartCubeDriverResolution {
		.encrypted { address in
			driver(
				layout,
				cipher: SaltedCipher(key, address: address),
				messageProtocol: messageProtocol,
				batteryInterval: batteryInterval
			)
		}
	}

	private static func driver(
		_ layout: EncryptedLayout,
		cipher: any MessageCipher,
		messageProtocol: any CubeMessageProtocol,
		batteryInterval: Duration? = nil
	) -> any SmartCubeDriver {
		EncryptedCubeDriver(
			command: GATTCharacteristic(service: layout.service, id: layout.command),
			state: GATTCharacteristic(service: layout.service, id: layout.state),
			cipher: cipher,
			messageProtocol: messageProtocol,
			batteryInterval: batteryInterval
		)
	}
}
