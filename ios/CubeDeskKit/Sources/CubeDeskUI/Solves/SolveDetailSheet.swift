import CubeDeskCore
import CubeDeskData
import SwiftUI

struct SolveDetailSheet: View {
	private enum Sheet: Identifiable {
		case event, session, text
		var id: Self { self }
	}

	let solveID: String
	var onDelete: ((String) -> Void)?
	@Environment(AppModel.self) private var model
	@Environment(\.dismiss) private var dismiss
	@Environment(\.verticalSizeClass) private var verticalSizeClass
	@State private var details: SolveDetails?
	@State private var loads = 0
	@State private var sheet: Sheet?
	@State private var confirmsDelete = false
	@State private var isEditingScramble = false
	@State private var scramble = ""
	@State private var isTimeHidden = false

	var body: some View {
		NavigationStack {
			Group {
				if let solve = model.library.solve(id: solveID) {
					ScrollView { content(solve) }
						.scrollDismissesKeyboard(.interactively)
						.navigationTitle(isTimeHidden ? TimeFormat.string(solve.time, decimals: decimals) : "")
						.onScrollGeometryChange(for: Bool.self) { $0.contentOffset.y + $0.contentInsets.top > 70 } action: {
							isTimeHidden = $1
						}
						.toolbar { actions(solve) }
				} else {
					Text("This solve was deleted")
						.foregroundStyle(Palette.secondaryText)
				}
			}
			.frame(maxWidth: .infinity, maxHeight: .infinity)
			.background(Palette.canvas)
			.navigationBarTitleDisplayMode(.inline)
			.toolbar {
				ToolbarItem(placement: .cancellationAction) {
					Button("Close", systemImage: "xmark") { dismiss() }
				}
			}
		}
		.presentationDragIndicator(.visible)
		.task(id: loads) {
			let loaded = try? await model.library.details(for: solveID)
			withAnimation(Motion.fade) { details = loaded ?? details ?? SolveDetails() }
		}
	}

	@ViewBuilder private func content(_ solve: Solve) -> some View {
		Group {
			if verticalSizeClass == .compact {
				HStack(alignment: .top, spacing: Spacing.xxl) {
					VStack(spacing: Spacing.xl) {
						heading(solve)
						facts(solve)
						notes(solve)
					}
					VStack(alignment: .leading, spacing: Spacing.xl) {
						smartSection(solve)
						ScrambleSection(solve: solve)
					}
				}
			} else {
				VStack(alignment: .leading, spacing: Spacing.xl) {
					heading(solve)
					smartSection(solve)
					facts(solve)
					ScrambleSection(solve: solve)
					notes(solve)
				}
			}
		}
		.padding(.horizontal, Spacing.xl)
		.padding(.bottom, Spacing.xxl)
		.sheet(item: $sheet) { sheet in
			switch sheet {
			case .event:
				EventPickerSheet(selection: solve.eventType) { event in
					model.library.updateSolve(solveID) { $0.eventType = event.id }
				}
			case .session:
				SessionPickerSheet(selection: solve.sessionID, makesNewCurrent: false, title: "Move to session") { session in
					model.library.updateSolve(solveID) { $0.sessionID = session.id }
				}
			case .text:
				SolveTextSheet(title: "Solve", solves: [solve])
			}
		}
		.alert("Delete this solve?", isPresented: $confirmsDelete) {
			Button("Cancel", role: .cancel) {}
			Button("Delete", role: .destructive, action: delete)
		}
		.alert("Edit scramble", isPresented: $isEditingScramble) {
			TextField("Scramble", text: $scramble)
				.autocorrectionDisabled()
				.textInputAutocapitalization(.never)
			Button("Cancel", role: .cancel) {}
			Button("Save") {
				let scramble = scramble.trimmingCharacters(in: .whitespacesAndNewlines)
				model.library.updateSolve(solveID) { $0.scramble = scramble }
			}
		}
	}

	private func heading(_ solve: Solve) -> some View {
		VStack(spacing: Spacing.s) {
			Text(TimeFormat.string(solve.time, decimals: decimals))
				.font(TimerFont(family: model.settings.device.timerFont).font(size: 76, relativeTo: .largeTitle))
				.lineLimit(1)
				.minimumScaleFactor(0.3)
				.opacity(isTimeHidden ? 0 : 1)
				.animation(Motion.fade, value: isTimeHidden)
				.foregroundStyle(solve.dnf ? Palette.danger : Palette.text)
				.contentTransition(.numericText())
			Text(subtitle(solve))
				.font(.subheadline)
				.foregroundStyle(Palette.secondaryText)
				.multilineTextAlignment(.center)
				.contentTransition(.opacity)
			PenaltyPicker(penalty: solve.penalty) { penalty in
				withAnimation(Motion.snappy) { model.library.setPenalty(penalty, forSolve: solveID) }
			}
			.frame(maxWidth: 320)
			.padding(.top, Spacing.m)
		}
		.frame(maxWidth: .infinity)
		.padding(.top, Spacing.s)
	}

	private func subtitle(_ solve: Solve) -> String {
		let raw = TimeFormat.string(solve.rawTime, decimals: decimals)
		return switch solve.penalty {
		case .none: (solve.endedAt ?? solve.startedAt).map(DateText.full) ?? "No date"
		case .plusTwo: "\(raw) plus a 2 second penalty"
		case .dnf: "Did not finish, stopped at \(raw)"
		}
	}

	private func facts(_ solve: Solve) -> some View {
		VStack(spacing: 0) {
			DetailRow(label: "Event", value: model.settings.event(id: solve.eventType)?.name ?? "Deleted event") {
				sheet = .event
			}
			line
			DetailRow(
				label: "Session", value: solve.sessionID.flatMap { model.library.session(id: $0)?.name } ?? "None"
			) {
				sheet = .session
			}
			if solve.penalty != .none, let date = solve.endedAt ?? solve.startedAt {
				line
				DetailRow(label: "Date", value: DateText.full(date))
			}
			if let inspection = details?.inspectionTime ?? solve.inspectionTime {
				line
				DetailRow(label: "Inspection", value: TimeFormat.duration(inspection, decimals: 1))
			}
			if let name = details?.smartDeviceName {
				line
				DetailRow(label: "Smart cube", value: name)
			}
		}
	}

	private var line: some View {
		Divider().overlay(Palette.line)
	}

	@ViewBuilder private func smartSection(_ solve: Solve) -> some View {
		if solve.isSmartCube {
			if let details {
				SmartSolveSection(solve: solve, details: details) { loads += 1 }
			} else {
				ProgressView().frame(maxWidth: .infinity, minHeight: 250)
			}
		}
	}

	private func notes(_ solve: Solve) -> some View {
		DetailSection("Notes") {
			NotesField(solve: solve, savedNotes: details?.notes)
		}
	}

	@ToolbarContentBuilder private func actions(_ solve: Solve) -> some ToolbarContent {
		ToolbarItem(placement: .primaryAction) {
			Menu("Share", systemImage: "square.and.arrow.up") {
				if let url = details?.shareURL {
					ShareLink("Share link", item: url)
				}
				Button("Share as text", systemImage: "text.alignleft") { sheet = .text }
			}
		}
		ToolbarItem(placement: .primaryAction) {
			Menu("More", systemImage: "ellipsis") {
				Button("Edit scramble", systemImage: "pencil") {
					scramble = solve.scramble
					isEditingScramble = true
				}
				Button("Delete solve", systemImage: "trash", role: .destructive) {
					if model.settings.confirmDeleteSolve { confirmsDelete = true } else { delete() }
				}
			}
		}
	}

	private var decimals: Int { model.settings.timerDecimalPoints }

	private func delete() {
		dismiss()
		if let onDelete { onDelete(solveID) } else { model.library.deleteSolve(solveID) }
	}
}
