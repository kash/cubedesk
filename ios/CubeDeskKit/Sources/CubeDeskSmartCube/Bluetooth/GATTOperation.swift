enum GATTOperation: Equatable, Sendable {
	case subscribe(GATTCharacteristic)
	case read(GATTCharacteristic)
	case write(GATTCharacteristic, [UInt8])

	var characteristic: GATTCharacteristic {
		switch self {
		case .subscribe(let characteristic), .read(let characteristic), .write(let characteristic, _):
			characteristic
		}
	}
}
