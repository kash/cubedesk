import CubeDeskCore
import SwiftUI

struct EventPickerSheet: View {
	let selection: String?
	let onSelect: (EventType) -> Void

	var body: some View {
		Text("Events")
	}
}
