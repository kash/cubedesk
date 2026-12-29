import SwiftUI

extension View {
	@ViewBuilder
	func sessionSearch(text: Binding<String>, count: Int) -> some View {
		if count > 8 || !text.wrappedValue.isEmpty {
			searchable(text: text, placement: .navigationBarDrawer(displayMode: .always), prompt: "Search sessions")
				.autocorrectionDisabled()
		} else {
			self
		}
	}
}
