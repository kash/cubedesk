import CubeDeskData
import SwiftUI

struct PasswordRulesText: View {
	let password: String

	var body: some View {
		ViewThatFits(in: .horizontal) {
			HStack(spacing: Spacing.m) { items(PasswordRule.allCases) }
			VStack(spacing: Spacing.xs) {
				HStack(spacing: Spacing.m) { items(PasswordRule.allCases.prefix(2)) }
				HStack(spacing: Spacing.m) { items(PasswordRule.allCases.suffix(2)) }
			}
			VStack(spacing: Spacing.xs) { items(PasswordRule.allCases) }
		}
		.font(.system(.footnote))
		.frame(maxWidth: .infinity)
		.animation(Motion.fade, value: password)
	}

	private func items(_ rules: some RandomAccessCollection<PasswordRule>) -> some View {
		ForEach(Array(rules), id: \.self) { rule in
			let isMet = rule.isMet(by: PasswordRules(password))
			Text(rule.label)
				.foregroundStyle(isMet ? Palette.green : Palette.secondaryText)
				.fixedSize()
				.accessibilityValue(isMet ? "Done" : "Needed")
		}
	}
}
