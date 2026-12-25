import CubeDeskCore
import SwiftUI

struct SolveTable<Header: View>: View {
	let contents: SolveListContents?
	let style: SolveRowStyle
	let isSelecting: Bool
	@Binding var selection: SolveSelection
	let actions: SolveTableActions
	@ViewBuilder let header: Header

	var body: some View {
		GeometryReader { proxy in
			Representable(table: self, insets: proxy.safeAreaInsets).ignoresSafeArea()
		}
	}

	private struct Representable: UIViewControllerRepresentable {
		let table: SolveTable
		let insets: EdgeInsets

		func makeUIViewController(context: Context) -> SolveTableController {
			SolveTableController()
		}

		func updateUIViewController(_ controller: SolveTableController, context: Context) {
			controller.actions = table.actions
			controller.onSelect = { id, isSelected in table.selection.set(id, isSelected: isSelected) }
			controller.setInsets(UIEdgeInsets(top: insets.top, left: 0, bottom: insets.bottom, right: 0))
			controller.setHeader(AnyView(table.header.environment(\.self, context.environment)))
			controller.show(table.contents, style: table.style)
			controller.setSelection(table.selection, isSelecting: table.isSelecting)
		}
	}
}
