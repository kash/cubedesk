import CubeDeskData
import SwiftUI

struct PasswordRulesText: View {
	let password: String
	@Environment(\.dynamicTypeSize) private var dynamicTypeSize

	var body: some View {
		let layout = dynamicTypeSize.isAccessibilitySize
			? AnyLayout(CenteredFlow(spacing: Spacing.s)) : AnyLayout(HStackLayout(spacing: Spacing.m))
		layout {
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
		.font(.caption)
		.lineLimit(1)
		.minimumScaleFactor(0.7)
		.frame(maxWidth: .infinity)
		.animation(Motion.fade, value: password)
	}
}
