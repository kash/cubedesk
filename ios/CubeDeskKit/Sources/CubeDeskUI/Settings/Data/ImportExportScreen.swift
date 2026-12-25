import SwiftUI

struct ImportExportScreen: View {
	private static let address = URL(string: "https://www.cubedesk.io/settings/data")!
	@Environment(AppModel.self) private var model
	@State private var isCopied = false

	var body: some View {
		SettingsPage(
			"Import and export",
			subtitle: "Bringing in times from csTimer or saving a copy of your solves works with files, so it's done on a computer."
		) {
			SettingsGroup {
				ForEach(Array(steps.enumerated()), id: \.offset) { index, text in step(index + 1, text) }
			}
			Text("What you import shows up here after the next sync.")
				.font(.subheadline)
				.foregroundStyle(Palette.secondaryText)
			VStack(spacing: Spacing.s) {
				ShareLink(item: Self.address) { Text("Send the link to your computer") }
					.buttonStyle(.primary)
				Button(isCopied ? "Copied" : "Copy link", action: copy)
					.buttonStyle(.quiet)
					.contentTransition(.opacity)
			}
		}
	}

	private var steps: [String] {
		model.account.isGuest
			? [
				"Create an account here, so your solves can travel", "Log in at cubedesk.io on a computer",
				"Open Settings, then Data",
			]
			: ["Log in at cubedesk.io as \(model.account.account?.username ?? "you")", "Open Settings, then Data", "Choose import or export"]
	}

	private func step(_ number: Int, _ text: String) -> some View {
		HStack(spacing: Spacing.l) {
			Text("\(number)")
				.numerals(44, relativeTo: .largeTitle)
				.foregroundStyle(Palette.text)
				.frame(minWidth: 24, alignment: .leading)
			SettingLabel(text)
			Spacer(minLength: 0)
		}
		.padding(.vertical, Spacing.s)
		.accessibilityElement(children: .combine)
	}

	private func copy() {
		Clipboard.copy(Self.address)
		Haptics.shared.succeed()
		withAnimation(Motion.fade) { isCopied = true }
		Task {
			try? await Task.sleep(for: .seconds(2))
			withAnimation(Motion.fade) { isCopied = false }
		}
	}
}
