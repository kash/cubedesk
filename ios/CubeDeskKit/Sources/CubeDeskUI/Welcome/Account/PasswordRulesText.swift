import CubeDeskData
import SwiftUI

struct PasswordRulesText: View {
	let password: String

	var body: some View {
		LeadingFlow(spacing: CGSize(width: 14, height: 4)) {
			ForEach(PasswordRule.allCases, id: \.self) { rule in
				let isMet = rule.isMet(by: PasswordRules(password))
				HStack(spacing: 5) {
					Circle()
						.fill(isMet ? Palette.ready : Palette.pressed)
						.frame(width: 6, height: 6)
					Text(rule.label)
						.foregroundStyle(isMet ? Palette.text : Palette.secondaryText)
				}
				.accessibilityElement(children: .combine)
				.accessibilityValue(isMet ? "Done" : "Needed")
			}
		}
		.font(.system(.footnote, weight: .medium))
		.animation(Motion.fade, value: password)
	}
}
