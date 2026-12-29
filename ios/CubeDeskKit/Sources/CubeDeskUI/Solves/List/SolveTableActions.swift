import CubeDeskCore

@MainActor
struct SolveTableActions {
	var open: (Solve) -> Void
	var setPenalty: (Solve, Solve.Penalty) -> Void
	var move: (Solve) -> Void
	var changeEvent: (Solve) -> Void
	var delete: (Solve) -> Bool
	var select: (Solve) -> Void
}
