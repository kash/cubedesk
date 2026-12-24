struct PhaseTwoNode {
	var edge: Int
	var edgeSymmetry: Int
	var corner: Int
	var cornerSymmetry: Int
	var middle: Int

	var isSolved: Bool {
		edge == 0 && corner == 0 && middle == 0
	}
}
