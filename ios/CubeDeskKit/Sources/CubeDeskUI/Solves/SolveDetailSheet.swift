import CubeDeskCore
import CubeDeskData
import SwiftUI

struct SolveDetailSheet: View {
	private enum Sheet: Identifiable {
		case event, session, scramble, text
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
	@State private var isTimeHidden = false

	var body: some View {
		let solve = model.library.solve(id: solveID)
		SheetPage(title(solve)) {
			ScrollViewReader { scroll in
				ScrollView {
					if let solve {
						content(solve, scroll)
					} else {
						Text("This solve was deleted")
							.font(.system(.callout))
							.foregroundStyle(Palette.secondaryText)
							.frame(maxWidth: .infinity)
							.padding(.top, 120)
					}
				}
				.scrollDismissesKeyboard(.interactively)
				.scrollIndicators(.hidden)
				.onScrollGeometryChange(for: Bool.self) { $0.contentOffset.y + $0.contentInsets.top > 72 } action: {
					let isHidden = $1
					withAnimation(Motion.fade) { isTimeHidden = isHidden }
				}
			}
		} actions: {
			if let solve { actions(solve) }
			IconButton("Close", systemImage: "xmark") { dismiss() }
		}
		.task(id: loads) {
			let loaded = try? await model.library.details(for: solveID)
			withAnimation(Motion.fade) { details = loaded ?? details ?? SolveDetails() }
		}
	}

	private func title(_ solve: Solve?) -> String {
		guard let solve, isTimeHidden else { return "Solve" }
		return TimeFormat.string(solve.time, decimals: decimals)
	}

	private func content(_ solve: Solve, _ scroll: ScrollViewProxy) -> some View {
		Group {
			if verticalSizeClass == .compact {
				HStack(alignment: .top, spacing: Spacing.xxl) {
					VStack(spacing: Spacing.xl) {
						heading(solve)
						facts(solve, scroll)
					}
					VStack(spacing: Spacing.xl) {
						ScrambleSection(solve: solve, typeID: scrambleType(solve), font: font)
						smartSection(solve, scroll)
					}
				}
			} else {
				VStack(spacing: Spacing.xl + Spacing.s) {
					heading(solve)
					ScrambleSection(solve: solve, typeID: scrambleType(solve), font: font)
					smartSection(solve, scroll)
					facts(solve, scroll)
				}
			}
		}
		.padding(.horizontal, Spacing.margin)
		.padding(.top, Spacing.l)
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
			case .scramble:
				ScrambleEditor(scramble: solve.scramble, typeID: scrambleType(solve), font: font) { scramble in
					model.library.updateSolve(solveID) { $0.scramble = scramble }
				}
			case .text:
				SolveTextSheet(title: "Solve", solves: [solve])
			}
		}
		.alert("Delete this solve?", isPresented: $confirmsDelete) {
			Button("Cancel", role: .cancel) {}
			Button("Delete", role: .destructive, action: delete)
		}
	}

	private func heading(_ solve: Solve) -> some View {
		VStack(spacing: 0) {
			DetailTime(
				text: TimeFormat.string(solve.time, decimals: decimals), font: font,
				color: solve.dnf ? Palette.danger : Palette.text
			)
			SolveContext(solve: solve, library: model.library, decimals: decimals).text
				.font(.system(.subheadline))
				.monospacedDigit()
				.multilineTextAlignment(.center)
				.foregroundStyle(Palette.secondaryText)
				.contentTransition(.opacity)
				.padding(.top, Spacing.s)
			PenaltyPicker(penalty: solve.penalty) { model.library.setPenalty($0, forSolve: solveID) }
				.padding(.top, Spacing.xl)
		}
	}

	private func facts(_ solve: Solve, _ scroll: ScrollViewProxy) -> some View {
		VStack(spacing: 0) {
			NotesField(solve: solve, savedNotes: details?.notes) {
				withAnimation(Motion.smooth) { scroll.scrollTo(Self.notesID, anchor: .center) }
			}
			.id(Self.notesID)
			Hairline()
			DetailRow(label: "Event", value: model.settings.event(id: solve.eventType)?.name ?? "Deleted event") {
				sheet = .event
			}
			Hairline()
			DetailRow(
				label: "Session", value: solve.sessionID.flatMap { model.library.session(id: $0)?.name } ?? "None"
			) {
				sheet = .session
			}
			if let inspection = details?.inspectionTime ?? solve.inspectionTime {
				Hairline()
				DetailRow(label: "Inspection", value: TimeFormat.duration(inspection, decimals: 1))
			}
			if let name = details?.smartDeviceName {
				Hairline()
				DetailRow(label: "Smart cube", value: name)
			}
		}
	}

	@ViewBuilder private func smartSection(_ solve: Solve, _ scroll: ScrollViewProxy) -> some View {
		if solve.isSmartCube {
			if let details {
				SmartSolveSection(solve: solve, details: details, decimals: decimals, font: font) {
					withAnimation(Motion.smooth) { scroll.scrollTo(Self.replayID, anchor: .top) }
				} retry: {
					loads += 1
				}
				.id(Self.replayID)
			} else {
				Color.clear.frame(height: 480)
			}
		}
	}

	private static let replayID = "replay"
	private static let notesID = "notes"

	@ViewBuilder private func actions(_ solve: Solve) -> some View {
		if let url = details?.shareURL {
			Menu {
				ShareLink("Share link", item: url)
				Button("Share as text", systemImage: "text.alignleft") { sheet = .text }
			} label: {
				IconButtonLabel(systemImage: "square.and.arrow.up")
			}
			.buttonStyle(PressFadeStyle())
			.accessibilityLabel("Share")
		} else {
			IconButton("Share as text", systemImage: "square.and.arrow.up") { sheet = .text }
		}
		Menu {
			Button("Copy scramble", systemImage: "doc.on.doc") { UIPasteboard.general.string = solve.scramble }
				.disabled(solve.scramble.isEmpty)
			Button("Edit scramble", systemImage: "pencil") { sheet = .scramble }
			Button("Delete solve", systemImage: "trash", role: .destructive) {
				if model.settings.confirmDeleteSolve { confirmsDelete = true } else { delete() }
			}
		} label: {
			IconButtonLabel(systemImage: "ellipsis")
		}
		.buttonStyle(PressFadeStyle())
		.accessibilityLabel("More")
	}

	private var font: TimerFont { TimerFont(family: model.settings.device.timerFont) }

	private var decimals: Int { model.settings.timerDecimalPoints }

	private func scrambleType(_ solve: Solve) -> String {
		model.settings.event(id: solve.eventType)?.scramble ?? ""
	}

	private func delete() {
		dismiss()
		if let onDelete { onDelete(solveID) } else { model.library.deleteSolve(solveID) }
	}
}
