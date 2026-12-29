import Foundation
import Observation

@MainActor
@Observable
final class AccountDraft {
	var email = ""
	var username = ""
	var password = ""
	var code = ""
	var newPassword = ""

	var trimmedEmail: String { email.trimmingCharacters(in: .whitespacesAndNewlines) }
	var trimmedUsername: String { username.trimmingCharacters(in: .whitespacesAndNewlines) }
	var trimmedCode: String { code.trimmingCharacters(in: .whitespacesAndNewlines) }
}
