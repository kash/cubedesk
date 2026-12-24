import CubeDeskCore
import SwiftUI

struct SessionPickerSheet: View {
	let selection: String?
	let onSelect: (Session) -> Void

	var body: some View {
		Text("Sessions")
	}
}
