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
		NavigationStack {
			Group {
				if let solve = model.library.solve(id: solveID) {
					ScrollViewReader { scroll in
						ScrollView { content(solve, scroll) }
							.scrollDismissesKeyboard(.interactively)
							.scrollIndicators(.hidden)
							.softTopEdge()
							.onScrollGeometryChange(for: Bool.self) {
								$0.contentOffset.y + $0.contentInsets.top > 130
							} action: { _, isHidden in
								withAnimation(Motion.fade) { isTimeHidden = isHidden }
							}
					}
					.toolbar { actions(solve) }
				} else {
					Text("This solve was deleted")
						.font(.system(.body, weight: .medium))
						.foregroundStyle(Palette.secondaryText)
				}
			}
			.frame(maxWidth: .infinity, maxHeight: .infinity)
			.background { Backdrop() }
			.navigationBarTitleDisplayMode(.inline)
			.toolbar {
				ToolbarItem(placement: .cancellationAction) {
					Button("Close", systemImage: "xmark") { dismiss() }
				}
			}
		}
		.presentationBackground(Palette.canvas)
		.task(id: loads) {
			let loaded = try? await model.library.details(for: solveID)
			withAnimation(Motion.fade) { details = loaded ?? details ?? SolveDetails() }
		}
	}

	private func content(_ solve: Solve, _ scroll: ScrollViewProxy) -> some View {
		Group {
			if verticalSizeClass == .compact {
				HStack(alignment: .top, spacing: Spacing.xxl) {
					VStack(alignment: .leading, spacing: Spacing.xl + Spacing.s) {
						heading(solve)
						notes(solve)
						facts(solve)
					}
					VStack(alignment: .leading, spacing: Spacing.xxl) {
						smartSection(solve, scroll)
						ScrambleSection(solve: solve)
					}
				}
			} else {
				VStack(alignment: .leading, spacing: Spacing.xxl) {
					VStack(alignment: .leading, spacing: Spacing.s) {
						heading(solve)
						smartSection(solve, scroll)
					}
					ScrambleSection(solve: solve)
					VStack(alignment: .leading, spacing: Spacing.m) {
						notes(solve)
						facts(solve)
					}
				}
			}
		}
		.padding(.horizontal, Spacing.margin)
		.padding(.top, Spacing.m)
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
				ScrambleEditor(scramble: solve.scramble, typeID: scrambleType(solve)) { scramble in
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
		VStack(alignment: .leading, spacing: 0) {
			HeroNumeral(
				TimeFormat.string(solve.time, decimals: decimals), color: solve.dnf ? Palette.danger : Palette.text
			)
			SolveContext(solve: solve, library: model.library, decimals: decimals).text
				.font(.system(.subheadline, weight: .medium))
				.monospacedDigit()
				.foregroundStyle(Palette.secondaryText)
				.contentTransition(.opacity)
				.padding(.top, Spacing.m + 2)
			PenaltyPicker(penalty: solve.penalty) { model.library.setPenalty($0, forSolve: solveID) }
				.padding(.top, Spacing.l)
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
			if let inspection = details?.inspectionTime ?? solve.inspectionTime {
				line
				DetailRow(label: "Inspection", value: TimeFormat.string(inspection, decimals: 1), isNumeral: true)
			}
			if let name = details?.smartDeviceName {
				line
				DetailRow(label: "Smart cube", value: name)
			}
		}
	}

	private var line: some View {
		Hairline()
	}

	@ViewBuilder private func smartSection(_ solve: Solve, _ scroll: ScrollViewProxy) -> some View {
		if solve.isSmartCube {
			if let details {
				SmartSolveSection(solve: solve, details: details, decimals: decimals) {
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

	private func notes(_ solve: Solve) -> some View {
		NotesField(solve: solve, savedNotes: details?.notes)
	}

	@ToolbarContentBuilder private func actions(_ solve: Solve) -> some ToolbarContent {
		ToolbarItem(placement: .principal) {
			Text(TimeFormat.string(solve.time, decimals: decimals))
				.font(Numerals.font(size: 28))
				.foregroundStyle(solve.dnf ? Palette.danger : Palette.text)
				.contentTransition(.numericText())
				.opacity(isTimeHidden ? 1 : 0)
				.accessibilityHidden(!isTimeHidden)
		}
		ToolbarItem(placement: .primaryAction) {
			if let url = details?.shareURL {
				Menu("Share", systemImage: "square.and.arrow.up") {
					ShareLink("Share link", item: url)
					Button("Share as text", systemImage: "text.alignleft") { sheet = .text }
				}
			} else {
				Button("Share as text", systemImage: "square.and.arrow.up") { sheet = .text }
			}
		}
		if #available(iOS 26, *) { ToolbarSpacer(.fixed, placement: .primaryAction) }
		ToolbarItem(placement: .primaryAction) {
			Menu("More", systemImage: "ellipsis") {
				Button("Copy scramble", systemImage: "doc.on.doc") { UIPasteboard.general.string = solve.scramble }
					.disabled(solve.scramble.isEmpty)
				Button("Edit scramble", systemImage: "pencil") { sheet = .scramble }
				Button("Delete solve", systemImage: "trash", role: .destructive) {
					if model.settings.confirmDeleteSolve { confirmsDelete = true } else { delete() }
				}
			}
		}
	}

	private var decimals: Int { model.settings.timerDecimalPoints }

	private func scrambleType(_ solve: Solve) -> String {
		model.settings.event(id: solve.eventType)?.scramble ?? ""
	}

	private func delete() {
		dismiss()
		if let onDelete { onDelete(solveID) } else { model.library.deleteSolve(solveID) }
	}
}
