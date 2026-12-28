import CubeDeskCore
import CubeDeskData
import SwiftUI

extension View {
	func detailSheet<Item: Identifiable, Content: View>(
		item: Binding<Item?>, isSolve: @escaping (Item) -> Bool, @ViewBuilder content: @escaping (Item) -> Content
	) -> some View {
		func selection(_ solve: Bool) -> Binding<Item?> {
			Binding {
				guard let value = item.wrappedValue, isSolve(value) == solve else { return nil }
				return value
			} set: { item.wrappedValue = $0 }
		}
		return sheet(item: selection(false), content: content)
			.solveCover(item: selection(true), content: content)
	}

	func solveCover<Item: Identifiable, Content: View>(
		item: Binding<Item?>, @ViewBuilder content: @escaping (Item) -> Content
	) -> some View {
		background {
			Color.clear
				.fullScreenCover(item: item, content: content)
				.transaction { $0.disablesAnimations = true }
		}
	}
}

struct SolveDetailSheet: View {
	private static let openAnimation = Animation.timingCurve(0.23, 0.28, 0.21, 1, duration: 0.32)

	let solveID: String
	@Environment(AppModel.self) private var model
	@Environment(\.dismiss) private var dismiss
	@Environment(\.verticalSizeClass) private var verticalSizeClass
	@Environment(\.dynamicTypeSize) private var typeSize
	@Environment(\.accessibilityReduceMotion) private var reduceMotion
	@Environment(\.accessibilityReduceTransparency) private var reduceTransparency
	@State private var isOpen = false
	@State private var drag: CGFloat = 0
	@State private var drawerHeight: CGFloat = 0
	@State private var details: SolveDetails?
	@State private var replay: SolveReplay?
	@State private var hasAskedServer = false
	@State private var loads = 0
	@State private var confirmsDelete = false
	@State private var isCreatingSession = false
	@State private var sessionName = ""
	@State private var notes = ""

	var body: some View {
		let solve = model.library.solve(id: solveID)
		GeometryReader { proxy in
			let width = min(proxy.size.width, 780)
			let columns = verticalSizeClass == .compact && width >= 550 && !typeSize.isAccessibilitySize
			let bottom = proxy.safeAreaInsets.bottom
			let dragFraction = min(1, drag / max(1, drawerHeight + bottom))
			let hiddenFraction = isOpen ? dragFraction : 1
			ZStack(alignment: .bottom) {
				Color.black.opacity(0.55 * (1 - hiddenFraction))
					.ignoresSafeArea()
					.onTapGesture { close() }
					.accessibilityHidden(true)
				VStack(spacing: 0) {
					Capsule().fill(Palette.pressed).frame(width: 36, height: 5)
						.frame(maxWidth: .infinity, minHeight: 32)
						.contentShape(.rect)
						.onTapGesture { close() }
						.accessibilityLabel("Close solve")
						.accessibilityAddTraits(.isButton)
						.accessibilityAction { close() }
					if let solve {
						content(solve, width: width - 2 * Spacing.sheetMargin, columns: columns)
					} else {
						Text("This solve was deleted")
							.foregroundStyle(Palette.secondaryText)
							.padding(.vertical, Spacing.xxl)
					}
				}
				.frame(width: width)
				.contentShape(.rect)
				.gesture(pull)
				.accessibilityAddTraits(.isModal)
				.background { glass.padding(.bottom, -bottom) }
				.opacity(reduceMotion && !isOpen ? 0 : 1)
				.onGeometryChange(for: CGFloat.self, of: \.size.height) { drawerHeight = $0 }
				.modifier(DrawerSlide(fraction: reduceMotion ? dragFraction : hiddenFraction, bottom: bottom))
			}
			.frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottom)
		}
		.presentationBackground(.clear)
		.dropdownHost()
		.accessibilityAction(.escape) { close() }
		.onAppear {
			withAnimation(reduceMotion ? Motion.fade : Self.openAnimation) { isOpen = true }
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

	private var glass: some View {
		let shape = UnevenRoundedRectangle(topLeadingRadius: 32, topTrailingRadius: 32)
		return shape
			.fill(.ultraThinMaterial)
			.overlay(shape.fill(Palette.sheet.opacity(reduceTransparency ? 1 : 0.22)))
			.overlay(shape.strokeBorder(.white.opacity(0.1), lineWidth: 0.5))
			.shadow(color: .black.opacity(0.3), radius: 20, y: 6)
	}

	private func close(deleting: Bool = false) {
		guard isOpen else { return }
		let animation = drag > 0 ? Animation.linear(duration: 0.16) : .easeIn(duration: 0.22)
		withAnimation(animation, completionCriteria: .removed) {
			isOpen = false
		} completion: {
			dismiss()
			if deleting { model.undo.delete(solveID) }
		}
	}

	private var pull: SolveDismissGesture {
		SolveDismissGesture { distance in
			drag = distance
		} onEnd: { shouldDismiss in
			if shouldDismiss {
				close()
			} else {
				withAnimation(.smooth(duration: 0.26)) { drag = 0 }
			}
		}
	}

	private func content(_ solve: Solve, width: CGFloat, columns: Bool) -> some View {
		Group {
			if columns {
				let columnWidth = (width - Spacing.xl) / 2
				HStack(spacing: Spacing.xl) {
					DetailScroll { scroll in
						VStack(spacing: Spacing.m) {
							heading(solve)
							facts(solve, scroll)
						}
					}
					DetailScroll { scroll in
						scramble(solve, scroll, width: columnWidth)
					}
				}
			} else {
				VStack(spacing: 0) {
					heading(solve)
						.fixedSize(horizontal: false, vertical: true)
					DetailScroll { scroll in
						VStack(spacing: 0) {
							scramble(solve, scroll, width: width)
								.padding(.top, Spacing.m)
							facts(solve, scroll)
						}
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
			Button("Delete", role: .destructive) { close(deleting: true) }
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

	private func facts(_ solve: Solve, _ scroll: ScrollViewProxy) -> some View {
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
			Hairline()
			NotesField(solve: solve, savedNotes: details?.notes, text: $notes) {
				withAnimation(Motion.smooth) { scroll.scrollTo(Self.notesID, anchor: .center) }
			}
			.id(Self.notesID)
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
	private static let notesID = "notes"

	private func more(_ solve: Solve) -> some View {
		Dropdown(sections: { moreOptions(solve) }) {
			IconButtonLabel(systemImage: "ellipsis")
		}
		.accessibilityLabel("More")
	}

	private func moreOptions(_ solve: Solve) -> [DropdownSection] {
		[DropdownSection(items: [
			DropdownItem(title: "Copy scramble", systemImage: "doc.on.doc", isDisabled: solve.scramble.isEmpty) {
				UIPasteboard.general.string = solve.scramble
				Haptics.shared.succeed()
			},
			DropdownItem(title: "Delete solve", systemImage: "trash", role: .destructive) {
				if model.settings.confirmDeleteSolve { confirmsDelete = true } else { close(deleting: true) }
			},
		])]
	}

	private var font: TimerFont { TimerFont(family: model.settings.device.timerFont) }

	private var decimals: Int { model.settings.timerDecimalPoints }

	private func scrambleType(_ solve: Solve) -> String {
		model.settings.event(id: solve.eventType)?.scramble ?? ""
	}
}

private struct DrawerSlide: GeometryEffect {
	var fraction: CGFloat
	let bottom: CGFloat

	var animatableData: CGFloat {
		get { fraction }
		set { fraction = newValue }
	}

	func effectValue(size: CGSize) -> ProjectionTransform {
		ProjectionTransform(CGAffineTransform(translationX: 0, y: fraction * (size.height + bottom)))
	}
}

private struct DetailScroll<Content: View>: View {
	@ViewBuilder let content: (ScrollViewProxy) -> Content
	@State private var height: CGFloat?

	var body: some View {
		ScrollViewReader { scroll in
			ScrollView {
				content(scroll)
					.frame(maxWidth: .infinity)
					.onGeometryChange(for: CGFloat.self, of: \.size.height) { height = $0 }
			}
			.frame(maxHeight: height)
			.scrollDismissesKeyboard(.interactively)
			.scrollIndicators(.hidden)
			.scrollBounceBehavior(.basedOnSize)
		}
	}
}
