enum BluetoothError: Error, Equatable {
	case unavailable
	case deviceNotFound
	case missingCharacteristic
	case disconnected
	case timedOut
}
