import CubeDeskCore
import CubeDeskData
import SwiftUI

struct SolveDetailSheet: View {
	let solveID: String
	@Environment(AppModel.self) private var model
	@Environment(\.dismiss) private var dismiss
	@Environment(\.verticalSizeClass) private var verticalSizeClass
	@Environment(\.dynamicTypeSize) private var typeSize
	@State private var deleteOnDismiss = false
	@State private var details: SolveDetails?
	@State private var replay: SolveReplay?
	@State private var hasAskedServer = false
	@State private var loads = 0
	@State private var confirmsDelete = false
	@State private var isCreatingSession = false
	@State private var sessionName = ""
	@State private var notes = ""
	@State private var isEditingNotes = false

	var body: some View {
		let solve = model.library.solve(id: solveID)
		GeometryReader { proxy in
			if let solve {
				let width = max(0, proxy.size.width - 2 * Spacing.sheetMargin)
				let columns = verticalSizeClass == .compact && width >= 450 && !typeSize.isAccessibilitySize
				content(solve, width: width, columns: columns)
					.padding(.top, columns ? Spacing.l : Spacing.xl)
			} else {
				Text("This solve was deleted")
					.foregroundStyle(Palette.secondaryText)
					.frame(maxWidth: .infinity, maxHeight: .infinity)
			}
		}
		.presentationDetents(typeSize.isAccessibilitySize ? [.large] : [.height(500), .large])
		.presentationDragIndicator(.visible)
		.presentationCompactAdaptation(.sheet)
		.onDisappear {
			if deleteOnDismiss { model.undo.delete(solveID) }
		}
		.task(id: loads) {
			let library = model.library
			if details == nil {
				let stored = await library.storedDetails(for: solveID)
				show(stored, hasAskedServer: !library.hasRemoteDetails)
			}
			guard library.hasRemoteDetails else { return }
			let loaded = try? await library.details(for: solveID)
			show(loaded ?? details, hasAskedServer: true)
		}
	}

	private func show(_ details: SolveDetails?, hasAskedServer: Bool) {
		withAnimation(Motion.fade) {
			if details?.smartTurns != self.details?.smartTurns, let solve = model.library.solve(id: solveID) {
				replay = details?.smartTurns.flatMap {
					RecordedSolve(eventType: solve.eventType, encodedTurns: $0).map(SolveReplay.init)
				}
			}
			self.details = details
			self.hasAskedServer = hasAskedServer
		}
	}

	private func delete() {
		deleteOnDismiss = true
		dismiss()
	}

	private func content(_ solve: Solve, width: CGFloat, columns: Bool) -> some View {
		Group {
			if columns {
				let columnWidth = (width - Spacing.xl) / 2
				HStack(spacing: Spacing.xl) {
					factsColumn(solve) { _ in
						heading(solve).padding(.bottom, Spacing.m)
					}
					DetailScroll { scroll in
						scramble(solve, scroll, width: columnWidth)
					}
				}
			} else {
				VStack(spacing: 0) {
					heading(solve)
						.fixedSize(horizontal: false, vertical: true)
					factsColumn(solve) { scroll in
						scramble(solve, scroll, width: width)
							.padding(.top, Spacing.m)
					}
				}
			}
		}
		.padding(.horizontal, Spacing.sheetMargin)
		.padding(.bottom, Spacing.s)
		.alert("New session", isPresented: $isCreatingSession) {
			TextField("Session name", text: $sessionName)
			Button("Cancel", role: .cancel) {}
			Button("Create") {
				let session = model.library.createSession(name: trimmedName, makeCurrent: false)
				model.library.updateSolve(solveID) { $0.sessionID = session.id }
			}
			.disabled(trimmedName.isEmpty)
		}
		.alert("Delete this solve?", isPresented: $confirmsDelete) {
			Button("Cancel", role: .cancel) {}
			Button("Delete", role: .destructive) { delete() }
		}
	}

	private var trimmedName: String {
		String(sessionName.trimmingCharacters(in: .whitespacesAndNewlines).prefix(200))
	}

	private func scramble(_ solve: Solve, _ scroll: ScrollViewProxy, width: CGFloat) -> some View {
		VStack(spacing: 0) {
			ScrambleSection(solve: solve, typeID: scrambleType(solve), font: font, width: width) {
				withAnimation(Motion.smooth) { scroll.scrollTo(ScrambleSection.movesID, anchor: .top) }
			}
			if solve.isSmartCube {
				smartSection(solve, scroll)
					.padding(.bottom, Spacing.m)
			}
		}
	}

	private func heading(_ solve: Solve) -> some View {
		VStack(spacing: Spacing.l) {
			HStack(alignment: .top, spacing: Spacing.m) {
				VStack(alignment: .leading, spacing: Spacing.s) {
					DetailTime(
						text: TimeFormat.string(solve.time, decimals: decimals), font: font,
						color: solve.dnf ? Palette.danger : Palette.text
					)
					SolveContext(solve: solve, decimals: decimals).text
						.font(.system(.footnote))
						.monospacedDigit()
						.foregroundStyle(Palette.secondaryText)
						.contentTransition(.opacity)
				}
				.frame(maxWidth: .infinity, alignment: .leading)
				HStack(spacing: Spacing.s) {
					SolveShareButton(solve: solve, notes: notes)
					more(solve)
				}
				.frame(height: 48)
			}
			.padding(.top, Spacing.s)
			Hairline()
		}
	}

	private func factsColumn(
		_ solve: Solve, @ViewBuilder above: @escaping (ScrollViewProxy) -> some View
	) -> some View {
		VStack(spacing: 0) {
			DetailScroll(editingNotes: isEditingNotes) { scroll in
				VStack(spacing: 0) {
					above(scroll)
					facts(solve)
				}
			}
			if isEditingNotes {
				Hairline()
				NotesEditor(text: $notes, isEditing: $isEditingNotes)
			}
		}
	}

	private func facts(_ solve: Solve) -> some View {
		VStack(spacing: 0) {
			DetailRow(label: "Event") {
				EventDropdown(event: model.settings.event(id: solve.eventType), isInHeader: false) { event in
					guard let event else { return }
					model.library.updateSolve(solveID) { $0.eventType = event.id }
				}
			}
			Hairline()
			DetailRow(label: "Session") {
				SessionDropdown(
					session: solve.sessionID.flatMap { model.library.session(id: $0) },
					allowsAll: false, isInHeader: false,
					create: {
						sessionName = ""
						isCreatingSession = true
					}
				) { session in
					guard let session else { return }
					model.library.updateSolve(solveID) { $0.sessionID = session.id }
				}
			}
			Hairline()
			PenaltyPicker(penalty: solve.penalty) { model.library.setPenalty($0, forSolve: solveID) }
			if let inspection = details?.inspectionTime ?? solve.inspectionTime {
				Hairline()
				DetailRow(label: "Inspection") { Text(TimeFormat.duration(inspection, decimals: 1)) }
			}
			if let name = details?.smartDeviceName {
				Hairline()
				DetailRow(label: "Smart cube") { Text(name) }
			}
			if !isEditingNotes { Hairline() }
			NotesField(solve: solve, savedNotes: details?.notes, text: $notes, isEditing: $isEditingNotes)
		}
	}

	@ViewBuilder private func smartSection(_ solve: Solve, _ scroll: ScrollViewProxy) -> some View {
		if let details {
			SmartSolveSection(
				solve: solve, details: details, replay: replay, decimals: decimals, font: font, awaitsSteps: !hasAskedServer
			) {
				withAnimation(Motion.smooth) { scroll.scrollTo(Self.replayID, anchor: .top) }
			} retry: {
				loads += 1
			}
			.id(Self.replayID)
		} else {
			Color.clear.frame(height: 480)
		}
	}

	private static let replayID = "replay"

	private func more(_ solve: Solve) -> some View {
		Menu {
			Button("Copy scramble", systemImage: "doc.on.doc") {
				UIPasteboard.general.string = solve.scramble
				Haptics.shared.succeed()
			}
			.disabled(solve.scramble.isEmpty)
			Button("Delete solve", systemImage: "trash", role: .destructive) {
				if model.settings.confirmDeleteSolve { confirmsDelete = true } else { delete() }
			}
		} label: {
			IconButtonLabel(systemImage: "ellipsis")
		}
		.menuOrder(.fixed)
		.accessibilityLabel("More")
	}

	private var font: TimerFont { TimerFont(family: model.settings.device.timerFont) }

	private var decimals: Int { model.settings.timerDecimalPoints }

	private func scrambleType(_ solve: Solve) -> String {
		model.settings.event(id: solve.eventType)?.scramble ?? ""
	}
}

private struct DetailScroll<Content: View>: View {
	var editingNotes = false
	@ViewBuilder let content: (ScrollViewProxy) -> Content
	@State private var position = ScrollPosition()

	var body: some View {
		ScrollViewReader { scroll in
			ScrollView {
				content(scroll)
					.frame(maxWidth: .infinity)
			}
			.scrollPosition($position)
			.onScrollGeometryChange(for: CGFloat.self, of: \.containerSize.height) { previous, height in
				if editingNotes && height < previous { position.scrollTo(edge: .bottom) }
			}
			.scrollDismissesKeyboard(.interactively)
			.scrollIndicators(.hidden)
			.scrollBounceBehavior(.basedOnSize)
		}
	}
}
