import CubeDeskCore
import SwiftUI

struct TimerSheets: ViewModifier {
	@Bindable var model: TimerModel
	@State private var sessionName = ""

	func body(content: Content) -> some View {
		content
			.sheet(item: $model.sheet, content: sheet)
			.alert("New session", isPresented: $model.isNamingSession) {
				TextField("Name", text: $sessionName)
				Button("Cancel", role: .cancel) { sessionName = "" }
				Button("Create") {
					model.createSession(named: sessionName)
					sessionName = ""
				}
				.disabled(sessionName.allSatisfy(\.isWhitespace))
			}
			.confirmationDialog("Delete this solve?", isPresented: $model.isConfirmingDelete, titleVisibility: .visible) {
				Button("Delete solve", role: .destructive, action: model.deleteSolve)
			}
	}

	@ViewBuilder
	private func sheet(_ sheet: TimerSheet) -> some View {
		switch sheet {
		case .events:
			EventPickerSheet(selection: model.settings.eventType) { event in
				model.settings.update { $0.eventType = event.id }
			}
		case .sessions:
			SessionPickerSheet(selection: model.settings.sessionID) { model.library.switchSession(to: $0.id) }
		case .editScramble:
			ScrambleEditor(model: model)
		case .solve(let id):
			SolveDetailSheet(solveID: id)
		case .average(let title, let time, let solves):
			AverageDetailSheet(title: title, time: time, solves: solves)
		case .customizeStats:
			CustomizeStatsSheet(model: model)
		case .connectCube:
			ConnectCubeSheet(cube: model.cube)
		case .connectTimer:
			ConnectTimerSheet(manager: model.smartTimer.manager)
		case .manageCubes:
			ManageDevicesSheet()
		}
	}
}
