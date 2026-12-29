import CubeDeskCore
import Foundation
import Testing

@testable import CubeDeskData

@MainActor
struct SyncTests {
	let server = FakeServer()
	let environment: AppEnvironment

	init() {
		environment = AppEnvironment(location: .memory, client: server.client, tokens: MemoryTokenStore())
	}

	private var library: Library { environment.library }

	private func logIn() async throws {
		try await environment.start()
		try await environment.account.logIn(email: "tester@cubedesk.test", password: "password")
		try await synced()
	}

	private func synced() async throws {
		repeat { await environment.sync.sync() } while environment.sync.status == .offline
		await library.store?.flush()
		await library.store?.flush()
		await environment.sync.sync()
	}

	private func save(_ time: Double) -> Solve {
		library.save(
			Solve(rawTime: time, eventType: "333", scramble: "R U", sessionID: nil, startedAt: .now, endedAt: .now)
		)
	}

	@Test func offlineEditsAreSentOnce() async throws {
		try await logIn()
		await server.set(offline: true)
		let kept = save(10)
		let deleted = save(11)
		library.setPenalty(.dnf, forSolve: kept.id)
		library.deleteSolve(deleted.id)
		await environment.sync.sync()
		await server.set(offline: false)
		try await synced()

		#expect(await server.solveIDs == [kept.id])
		#expect(await server.isDNF(kept.id))
		#expect(await server.count(of: "solve.create") == 1)
		#expect(environment.sync.pendingChanges == 0)
	}

	@Test func lostResponsesDoNotDuplicateOrBlock() async throws {
		await server.assignSessionIDs()
		await server.loseResponses(to: "session.create", 2)
		await server.loseResponses(to: "solve.create", 2)
		try await logIn()
		let solve = save(10)
		let next = save(9)
		try await synced()

		#expect(await server.sessionCount == 1)
		#expect(await server.solveIDs == [solve.id, next.id])
		#expect(environment.sync.pendingChanges == 0)
	}

	@Test func sessionTakesTheIDTheServerChose() async throws {
		await server.assignSessionIDs()
		try await logIn()
		let local = library.createSession(name: "Mine")
		let solve = save(10)
		try await synced()

		let session = try #require(library.session(id: local.id))
		#expect(session.id.hasPrefix("assigned-"))
		#expect(await server.sessionID(of: solve.id) == session.id)
		#expect(library.solve(id: solve.id)?.sessionID == session.id)
		#expect(library.currentSession == session)
	}

	@Test func rejectedChangesDoNotBlockTheQueue() async throws {
		try await logIn()
		let solve = save(10)
		try await synced()
		await server.deleteSolve(solve.id)
		library.setPenalty(.dnf, forSolve: solve.id)
		let next = save(9)
		try await synced()

		#expect(await server.solveIDs == [next.id])
		#expect(library.solves().map(\.id) == [next.id])
	}

	@Test func laterEditsWaitForAFailedOne() async throws {
		try await logIn()
		await server.fail("solve.create", times: 3)
		let failed = save(10)
		await library.store?.flush()
		for _ in 0..<3 { await environment.sync.sync() }
		#expect(environment.sync.failedChanges == 1)

		library.setPenalty(.dnf, forSolve: failed.id)
		let other = library.createSession(name: "Other")
		await library.store?.flush()
		await server.fail("solve.create", times: 1)
		await environment.sync.sync()
		#expect(await server.sessionCount == 2)
		#expect(await server.count(of: "solve.update") == 0)

		try await synced()
		#expect(await server.isDNF(failed.id))
		#expect(library.session(id: other.id) != nil)
		#expect(environment.sync.pendingChanges == 0)
	}

	@Test func unsentSolveOutlivesItsDeletedSession() async throws {
		try await logIn()
		let session = library.createSession(name: "Practice")
		_ = save(10)
		try await synced()
		await server.set(offline: true)
		let unsent = save(9)
		await server.deleteSession(session.id)
		await server.set(offline: false)
		try await synced()

		#expect(library.solves().map(\.id) == [unsent.id])
		#expect(library.currentSession?.name == "Practice")
		#expect(await server.sessionID(of: unsent.id) == library.currentSession?.id)
	}

	@Test func interruptedRepairIsRetried() async throws {
		try await logIn()
		let solve = save(10)
		let other = save(9)
		try await synced()
		await server.deleteSolve(solve.id, leavingRecord: false)
		await server.loseResponses(to: "solve.list")
		try await synced()

		#expect(library.solves().map(\.id) == [other.id])
	}

	@Test func interruptedGuestMergeKeepsNewerSolves() async throws {
		try await environment.start()
		let first = save(10)
		let guest = try #require(library.store).database
		await library.store?.flush()
		let account = try Database(url: nil, recordsChanges: true)
		try await account.perform(.updateSettings(["event_type": .text("fto")]))
		let imported = try await account.merge(try await guest.guestData(), includingSettings: false)
		#expect(imported.settings["event_type"] == .text("fto"))
		#expect(imported.settings["session_id"] == nil)
		try await account.perform(.deleteSolve(id: first.id))

		let second = save(9)
		await library.store?.flush()
		for _ in 0..<2 { _ = try await account.merge(try await guest.guestData(), includingSettings: false) }
		#expect(try await account.allSolves().map(\.id) == [second.id])
		#expect(try await account.sessions().count == 1)
	}

	@Test func expiredLoginKeepsUnsentSolves() async throws {
		let folder = URL.temporaryDirectory.appending(path: "cubedesk-\(UUID().uuidString)")
		defer { try? FileManager.default.removeItem(at: folder) }
		let environment = AppEnvironment(location: .directory(folder), client: server.client, tokens: MemoryTokenStore())
		try await environment.start()
		try await environment.account.logIn(email: "tester@cubedesk.test", password: "password")
		await environment.sync.sync()

		await server.set(rejectsLogin: true)
		let solve = environment.library.save(
			Solve(rawTime: 10, eventType: "333", scramble: "R U", sessionID: nil, startedAt: .now, endedAt: .now)
		)
		for _ in 0..<100 where environment.account.account != nil {
			await environment.sync.sync()
			try await Task.sleep(for: .milliseconds(50))
		}
		#expect(environment.account.account == nil)
		#expect(environment.account.hasBeenLoggedOut)
		#expect(environment.account.remembered?.username == "tester")
		#expect(environment.library.solve(id: solve.id) == nil)

		await server.set(rejectsLogin: false)
		try await environment.account.logIn(email: "tester@cubedesk.test", password: "password")
		for _ in 0..<3 {
			await environment.sync.sync()
			await environment.library.store?.flush()
		}
		#expect(await server.solveIDs.contains(solve.id))
		#expect(environment.library.solve(id: solve.id) != nil)
	}

	@Test func incrementalIndexMatchesARebuild() {
		var solves = SampleData.generate(solveCount: 400).solves
		let filters = [SolveFilter(), SolveFilter(eventType: "333"), SolveFilter(sessionID: solves[0].sessionID)]
		let unprepared = [
			SolveFilter(eventType: "222"), SolveFilter(sessionID: "moved", fromTimerOnly: false),
			SolveFilter(eventType: "222", sessionID: "moved"), SolveFilter(eventType: "333", sessionID: solves[0].sessionID),
		]
		var index = SolveIndex(solves, preparing: filters)

		for size in [1, 5, 40, 120] {
			let edited = solves.shuffled().prefix(size)
			var changes: [SolveIndex.Change] = []
			for (offset, old) in edited.enumerated() {
				var new = old
				new.penalty = .dnf
				new.eventType = "222"
				if offset % 4 == 1 { new.sessionID = "moved" }
				solves.removeAll { $0.id == old.id }
				if offset % 3 > 0 { solves.append(new) }
				changes.append(SolveIndex.Change(old: old, new: offset % 3 > 0 ? new : nil))
			}
			index.apply(changes)
			var rebuilt = SolveIndex(solves)
			for filter in filters + unprepared { #expect(index.solves(filter) == rebuilt.solves(filter)) }
			#expect(index.countsByEvent.filter { $0.value > 0 } == rebuilt.countsByEvent)
		}
	}
}
