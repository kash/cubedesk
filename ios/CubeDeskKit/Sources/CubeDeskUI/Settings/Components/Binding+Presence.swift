import SwiftUI

extension Binding {
	@MainActor
	func isPresent<Wrapped: Sendable>() -> Binding<Bool> where Value == Wrapped? {
		Binding<Bool> { wrappedValue != nil } set: { if !$0 { wrappedValue = nil } }
	}
}
