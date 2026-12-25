import CubeDeskCore
import SwiftUI

struct SolveTable<Header: View>: UIViewControllerRepresentable {
	let contents: SolveListContents?
	let style: SolveRowStyle
	let isSelecting: Bool
	@Binding var selection: SolveSelection
	let bottomInset: CGFloat
	let actions: SolveTableActions
	@ViewBuilder let header: Header

	func makeUIViewController(context: Context) -> SolveTableController {
		SolveTableController()
	}

	func updateUIViewController(_ controller: SolveTableController, context: Context) {
		controller.actions = actions
		controller.onSelect = { id, isSelected in selection.set(id, isSelected: isSelected) }
		controller.setBottomInset(bottomInset)
		controller.setHeader(AnyView(header.environment(\.self, context.environment)))
		controller.show(contents, style: style)
		controller.setSelection(selection, isSelecting: isSelecting)
	}
}
