import CubeDeskData
import SwiftUI

struct AlgorithmSetScreen: View {
	let set: TrainerSet
	let create: (String) -> Void
	let practice: ([TrainerCase]) -> Void
	let open: (String) -> Void
	@Environment(AppModel.self) private var model
	@AppStorage("algorithmList") private var list = false
	@State private var isCreating = false
	@State private var query = ""
	@State private var status: TrainerLearningState?
	@State private var favoritesOnly = false
	@State private var collapsed: Set<String> = []
	@State private var expanded: [String: String] = [:]
	@State private var selection: Set<String> = []
	@State private var isSelecting = false
	@State private var actions = TrainerActions()

	private var store: TrainerStore { model.environment.trainer }
	private var filtering: Bool { favoritesOnly || status != nil || !query.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }

	var body: some View {
		let groups = store.groups(in: set)
		let cases = groups.flatMap(\.cases)
		let terms = query.lowercased().split(whereSeparator: \.isWhitespace)
		let filtered = filtering ? groups.compactMap { group in
			group.filtered { item in
				(!favoritesOnly || item.isFavorite) && (status == nil || item.learningState == status) && item.matches(terms)
			}
		} : groups
		let visible = filtered.flatMap(\.cases)
		ScrollViewReader { reader in
			ScrollView {
				LazyVStack(alignment: .leading, spacing: Spacing.xl) {
					header(cases, visible: visible, groups: filtered, reader: reader)
					if visible.isEmpty {
						empty
					} else {
						ForEach(filtered) { group in
							section(group).id(group.id)
						}
					}
				}
				.padding(.horizontal, Spacing.margin)
				.padding(.vertical, Spacing.l)
			}
			.scrollDismissesKeyboard(.immediately)
			.refreshable { await store.refresh() }
		}
		.background { Backdrop() }
		.navigationTitle(isSelecting ? "\(selection.count) selected" : set.title)
		.navigationBarTitleDisplayMode(.inline)
		.toolbar { toolbar(visible) }
		.safeAreaInset(edge: .bottom, spacing: 0) {
			if isSelecting {
				PracticeButton(cases: cases.filter { selection.contains($0.id) }, start: practice)
			}
		}
		.sheet(isPresented: $isCreating) {
			TrainerEditor(eventType: set.eventType, onSave: create)
		}
		.trainerAlerts(actions)
	}

	@ToolbarContentBuilder
	private func toolbar(_ visible: [TrainerCase]) -> some ToolbarContent {
		ToolbarItemGroup(placement: .topBarTrailing) {
			if isSelecting {
				let ids = Set(visible.map(\.id))
				let selected = ids.isSubset(of: selection)
				Button(selected ? "Clear" : "All") {
					if selected { selection.subtract(ids) } else { selection.formUnion(ids) }
				}
				Button("Cancel") {
					isSelecting = false
					selection = []
				}
			} else {
				Button(list ? "Grid view" : "List view", systemImage: list ? "square.grid.2x2" : "list.bullet") {
					list.toggle()
				}
				Menu {
					Button("Select cases", systemImage: "checkmark.circle") { isSelecting = true }
						.disabled(visible.isEmpty)
					Button("New case", systemImage: "plus") { isCreating = true }
				} label: {
					Label("More", systemImage: "ellipsis")
				}
			}
		}
	}

	private func header(_ cases: [TrainerCase], visible: [TrainerCase], groups: [AlgorithmGroup], reader: ScrollViewProxy) -> some View {
		VStack(alignment: .leading, spacing: Spacing.m) {
			if let summary = set.summary {
				Text(summary).font(.subheadline).foregroundStyle(Palette.secondaryText)
			}
			AlgorithmProgress(cases: cases)
			if cases.count > 12 || !query.isEmpty {
				HStack(spacing: Spacing.s) {
					Image(systemName: "magnifyingglass").foregroundStyle(Palette.secondaryText)
					TextField("Search cases", text: $query)
						.autocorrectionDisabled()
						.textInputAutocapitalization(.never)
						.submitLabel(.search)
					if !query.isEmpty {
						Button("Clear search", systemImage: "xmark.circle.fill") { query = "" }
							.labelStyle(.iconOnly)
					}
				}
				.font(.subheadline)
				.padding(.horizontal, Spacing.m)
				.frame(minHeight: ControlHeight.small)
				.background(Palette.surface, in: .rect(cornerRadius: Radius.control))
			}
			controls(visible)
			if groups.count > 1 {
				ScrollView(.horizontal) {
					HStack(spacing: Spacing.s) {
						ForEach(groups) { group in
							Button {
								collapsed.remove(group.id)
								withAnimation(Motion.snappy) { reader.scrollTo(group.id, anchor: .top) }
							} label: {
								Pill("\(group.name)  \(group.cases.count)")
							}
							.buttonStyle(PressFadeStyle())
						}
					}
					.padding(.horizontal, Spacing.margin)
				}
				.scrollIndicators(.hidden)
				.padding(.horizontal, -Spacing.margin)
			}
		}
	}

	private func controls(_ visible: [TrainerCase]) -> some View {
		HStack(spacing: Spacing.s) {
			Menu {
				Picker("Case status", selection: $status) {
					Text("All cases").tag(nil as TrainerLearningState?)
					ForEach(TrainerLearningState.allCases, id: \.self) { state in
						Label(state.title, systemImage: state.symbol).tag(state)
					}
				}
				.pickerStyle(.inline)
			} label: {
				PickerLabel(status?.title ?? "All cases")
					.font(.subheadline.weight(.medium))
					.padding(.horizontal, Spacing.m)
					.frame(minHeight: ControlHeight.small)
					.outlined()
			}
			Button { favoritesOnly.toggle() } label: {
				Image(systemName: favoritesOnly ? "star.fill" : "star")
					.foregroundStyle(favoritesOnly ? Palette.yellow : Palette.text)
					.frame(width: ControlHeight.small, height: ControlHeight.small)
					.outlined()
			}
			.accessibilityLabel("Favorites only")
			.accessibilityAddTraits(favoritesOnly ? .isSelected : [])
			Spacer(minLength: 0)
			if !isSelecting {
				let favorites = visible.filter(\.isFavorite)
				Menu {
					Button("Drill all (\(visible.count))", systemImage: "play.fill") { practice(visible) }
					Button("Drill favorites (\(favorites.count))", systemImage: "star.fill") { practice(favorites) }
						.disabled(!favorites.contains { !$0.setups.isEmpty })
				} label: {
					Pill("Drill", systemImage: "play.fill", isSelected: true)
				}
				.disabled(!visible.contains { !$0.setups.isEmpty })
			}
		}
	}

	private func section(_ group: AlgorithmGroup) -> some View {
		let closed = collapsed.contains(group.id) && !filtering
		return VStack(alignment: .leading, spacing: Spacing.m) {
			if !group.name.isEmpty {
				let cases = group.cases
				HStack {
					Button {
						if closed { collapsed.remove(group.id) } else { collapsed.insert(group.id) }
					} label: {
						HStack(spacing: Spacing.s) {
							if !filtering {
								Image(systemName: closed ? "chevron.right" : "chevron.down")
									.font(.caption.bold()).frame(width: 14)
							}
							VStack(alignment: .leading, spacing: 2) {
								Text(group.name).font(.headline)
								Text(filtering ? "\(cases.count) of \(group.total) cases" :
									"\(cases.count { $0.learningState == .learned }) / \(group.total) learned")
									.font(.caption).foregroundStyle(Palette.secondaryText)
							}
							Spacer(minLength: 0)
						}
						.multilineTextAlignment(.leading)
						.frame(minHeight: ControlHeight.compact)
						.contentShape(.rect)
					}
					.buttonStyle(PressFadeStyle())
					.allowsHitTesting(!filtering)
					if !isSelecting { drill(group.name, cases) }
				}
			}
			if !closed {
				ForEach(group.subgroups) { subgroup in
					if subgroup.name.isEmpty {
						grid(subgroup.cases)
					} else {
						subgroupRow(subgroup, in: group)
					}
				}
			}
		}
	}

	private func subgroupRow(_ subgroup: CaseGroup, in group: AlgorithmGroup) -> some View {
		let isOpen = expanded[group.id] == subgroup.id || filtering
		return VStack(alignment: .leading, spacing: Spacing.s) {
			HStack(spacing: Spacing.m) {
				Button {
					expanded[group.id] = isOpen ? nil : subgroup.id
				} label: {
					HStack(spacing: Spacing.m) {
						if !filtering, let cover = subgroup.cases.first {
							TrainerDiagram(algorithm: cover, cornersOnly: true).frame(width: 54, height: 54)
						}
						VStack(alignment: .leading, spacing: Spacing.xs) {
							Text(subgroup.name).font(.headline)
							if !filtering { AlgorithmProgress(cases: subgroup.cases, showPercent: false) }
						}
						.frame(maxWidth: .infinity, alignment: .leading)
						if !filtering {
							Image(systemName: isOpen ? "chevron.up" : "chevron.down")
								.font(.caption.bold()).foregroundStyle(Palette.secondaryText)
						}
					}
					.contentShape(.rect)
				}
				.buttonStyle(PressFadeStyle())
				.allowsHitTesting(!filtering)
				if !isSelecting { drill(subgroup.name, subgroup.cases) }
			}
			.padding(filtering ? 0 : Spacing.m)
			.background(filtering ? .clear : Palette.surface, in: .rect(cornerRadius: Radius.tile))
			if isOpen { grid(subgroup.cases) }
		}
	}

	private func drill(_ name: String, _ cases: [TrainerCase]) -> some View {
		Button("Drill", systemImage: "play.fill") { practice(cases) }
			.buttonStyle(.outline)
			.accessibilityLabel("Drill \(name)")
			.disabled(!cases.contains { !$0.setups.isEmpty })
	}

	private func grid(_ cases: [TrainerCase]) -> some View {
		TrainerGrid(cases: cases, list: list, isSelecting: isSelecting, selection: $selection, actions: actions,
			open: open, practice: practice, select: { id in
				selection = [id]
				isSelecting = true
			})
	}

	private var empty: some View {
		ContentUnavailableView {
			Label(filtering ? "No matching cases" : "No cases yet", systemImage: "square.grid.3x3")
		} actions: {
			if filtering {
				Button("Show all cases") {
					status = nil
					favoritesOnly = false
					query = ""
				}
			} else if set.name == "Custom" {
				Button("New case") { isCreating = true }
			}
		}
	}
}
