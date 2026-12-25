import CubeDeskCore
import SwiftUI

struct TimerSheets: ViewModifier {
	@Bindable var model: TimerModel
	@State private var sessionName = ""

	func body(content: Content) -> some View {
		@Bindable var latest = model.latest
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
			.alert("Delete this solve?", isPresented: $latest.solveToDelete.isPresent(), presenting: latest.solveToDelete) { id in
				Button("Cancel", role: .cancel) {}
				Button("Delete", role: .destructive) { latest.delete(id) }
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
			ScrambleEditor(
				scramble: model.scramble.text, typeID: model.scramble.typeID, font: model.font, save: model.scramble.edit
			)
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
