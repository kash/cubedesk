// Ported from sq12phase by Shuang Chen (cs0x7f), as shipped in TNoodle (https://github.com/thewca/tnoodle-lib), GPL-3.0.
import {Random} from '@/util/scramble/random';

const N_SHAPES = 3678;
const N_PERMS = 40320;
const PRUN_INC = 2;
const MIN_DISTANCE = 11;
const FACT = [1, 1, 2, 6, 24, 120, 720, 5040];
const HALF_LAYERS = [0x00, 0x03, 0x06, 0x0c, 0x0f, 0x18, 0x1b, 0x1e, 0x30, 0x33, 0x36, 0x3c, 0x3f];

const SOLVED_UL = 0x011233;
const SOLVED_UR = 0x455677;
const SOLVED_DL = 0x998bba;
const SOLVED_DR = 0xddcffe;

interface ShapeTables {
	shapeIdx: Int32Array;
	shapePrun: Int8Array;
	shapePrunOpt: Int8Array;
	topMove: Int32Array;
	bottomMove: Int32Array;
	twistMove: Int32Array;
}

interface SquareTables {
	squarePrun: Int8Array;
	twistMove: Uint16Array;
	topMove: Uint16Array;
	bottomMove: Uint16Array;
}

function bitCount(value: number): number {
	let count = 0;
	let rest = value >>> 0;
	while (rest) {
		rest &= rest - 1;
		count++;
	}
	return count;
}

function binarySearch(values: Int32Array, key: number): number {
	let low = 0;
	let high = values.length - 1;
	while (low <= high) {
		const mid = (low + high) >>> 1;
		if (values[mid] < key) {
			low = mid + 1;
		} else if (values[mid] > key) {
			high = mid - 1;
		} else {
			return mid;
		}
	}
	return -(low + 1);
}

export class Square1Cube {
	ul = SOLVED_UL;
	ur = SOLVED_UR;
	dl = SOLVED_DL;
	dr = SOLVED_DR;
	ml = 0;

	isSolved(): boolean {
		return (
			this.ul === SOLVED_UL &&
			this.ur === SOLVED_UR &&
			this.dl === SOLVED_DL &&
			this.dr === SOLVED_DR &&
			this.ml === 0
		);
	}

	equals(other: Square1Cube): boolean {
		return (
			this.ul === other.ul &&
			this.ur === other.ur &&
			this.dl === other.dl &&
			this.dr === other.dr &&
			this.ml === other.ml
		);
	}

	copy(other: Square1Cube) {
		this.ul = other.ul;
		this.ur = other.ur;
		this.dl = other.dl;
		this.dr = other.dr;
		this.ml = other.ml;
	}

	doMove(move: number) {
		move <<= 2;
		if (move > 24) {
			move = 48 - move;
			const temp = this.ul;
			this.ul = ((this.ul >> move) | (this.ur << (24 - move))) & 0xffffff;
			this.ur = ((this.ur >> move) | (temp << (24 - move))) & 0xffffff;
		} else if (move > 0) {
			const temp = this.ul;
			this.ul = ((this.ul << move) | (this.ur >> (24 - move))) & 0xffffff;
			this.ur = ((this.ur << move) | (temp >> (24 - move))) & 0xffffff;
		} else if (move === 0) {
			const temp = this.ur;
			this.ur = this.dl;
			this.dl = temp;
			this.ml = 1 - this.ml;
		} else if (move >= -24) {
			move = -move;
			const temp = this.dl;
			this.dl = ((this.dl << move) | (this.dr >> (24 - move))) & 0xffffff;
			this.dr = ((this.dr << move) | (temp >> (24 - move))) & 0xffffff;
		} else {
			move = 48 + move;
			const temp = this.dl;
			this.dl = ((this.dl >> move) | (this.dr << (24 - move))) & 0xffffff;
			this.dr = ((this.dr >> move) | (temp << (24 - move))) & 0xffffff;
		}
	}

	pieceAt(idx: number): number {
		let ret: number;
		if (idx < 6) {
			ret = this.ul >> ((5 - idx) << 2);
		} else if (idx < 12) {
			ret = this.ur >> ((11 - idx) << 2);
		} else if (idx < 18) {
			ret = this.dl >> ((17 - idx) << 2);
		} else {
			ret = this.dr >> ((23 - idx) << 2);
		}
		return ret & 0x0f;
	}

	setPiece(idx: number, value: number) {
		if (idx < 6) {
			this.ul &= ~(0xf << ((5 - idx) << 2));
			this.ul |= value << ((5 - idx) << 2);
		} else if (idx < 12) {
			this.ur &= ~(0xf << ((11 - idx) << 2));
			this.ur |= value << ((11 - idx) << 2);
		} else if (idx < 18) {
			this.dl &= ~(0xf << ((17 - idx) << 2));
			this.dl |= value << ((17 - idx) << 2);
		} else if (idx < 24) {
			this.dr &= ~(0xf << ((23 - idx) << 2));
			this.dr |= value << ((23 - idx) << 2);
		} else {
			this.ml = value;
		}
	}

	getParity(): number {
		const arr = new Array<number>(16).fill(0);
		let cnt = 0;
		arr[0] = this.pieceAt(0);
		for (let i = 1; i < 24; i++) {
			if (this.pieceAt(i) !== arr[cnt]) {
				arr[++cnt] = this.pieceAt(i);
			}
		}

		let parity = 0;
		for (let a = 0; a < 16; a++) {
			for (let b = a + 1; b < 16; b++) {
				if (arr[a] > arr[b]) {
					parity ^= 1;
				}
			}
		}
		return parity;
	}

	getShapeIdx(): number {
		const half = (layer: number) => {
			let x = layer & 0x111111;
			x |= x >> 3;
			x |= x >> 6;
			return (x & 0xf) | ((x >> 12) & 0x30);
		};

		return getShape2Idx(
			(this.getParity() << 24) |
				(half(this.ul) << 18) |
				(half(this.ur) << 12) |
				(half(this.dl) << 6) |
				half(this.dr),
		);
	}
}

interface SquareCoord {
	edgePerm: number;
	cornerPerm: number;
	topEdgeFirst: boolean;
	botEdgeFirst: boolean;
	ml: number;
}

function set8Perm(arr: number[], idx: number) {
	let val = 0x76543210;
	for (let i = 0; i < 7; i++) {
		const p = FACT[7 - i];
		let v = Math.floor(idx / p);
		idx -= v * p;
		v <<= 2;
		arr[i] = (val >> v) & 7;
		const m = (1 << v) - 1;
		val = (val & m) + ((val >> 4) & ~m);
	}
	arr[7] = val;
}

function get8Perm(arr: number[]): number {
	let idx = 0;
	let val = 0x76543210;
	for (let i = 0; i < 7; i++) {
		const v = arr[i] << 2;
		idx = (8 - i) * idx + ((val >> v) & 7);
		val = (val - (0x11111110 << v)) | 0;
	}
	return idx;
}

let shapeTables: ShapeTables | null = null;
let squareTables: SquareTables | null = null;

function getShape2Idx(shape: number): number {
	const t = shapeTables as ShapeTables;
	return (binarySearch(t.shapeIdx, shape & 0xffffff) << 1) | (shape >> 24);
}

class Shape {
	top = 0;
	bottom = 0;
	parity = 0;

	constructor(private t: ShapeTables) {}

	getIdx(): number {
		return (binarySearch(this.t.shapeIdx, (this.top << 12) | this.bottom) << 1) | this.parity;
	}

	setIdx(idx: number) {
		this.parity = idx & 1;
		this.top = this.t.shapeIdx[idx >> 1];
		this.bottom = this.top & 0xfff;
		this.top >>= 12;
	}

	private turn(layer: number): [number, number, number] {
		let move = 0;
		let moveParity = 0;
		do {
			if ((layer & 0x800) === 0) {
				move += 1;
				layer = layer << 1;
			} else {
				move += 2;
				layer = (layer << 2) ^ 0x3003;
			}
			moveParity = 1 - moveParity;
		} while ((bitCount(layer & 0x3f) & 1) !== 0);

		return [layer, move, (bitCount(layer) & 2) === 0 ? moveParity : 0];
	}

	topMove(): number {
		const [layer, move, parity] = this.turn(this.top);
		this.top = layer;
		this.parity ^= parity;
		return move;
	}

	bottomMove(): number {
		const [layer, move, parity] = this.turn(this.bottom);
		this.bottom = layer;
		this.parity ^= parity;
		return move;
	}

	twistMove() {
		const temp = this.top & 0x3f;
		const p1 = bitCount(temp);
		const p3 = bitCount(this.bottom & 0xfc0);
		this.parity ^= 1 & ((p1 & p3) >> 1);
		this.top = (this.top & 0xfc0) | ((this.bottom >> 6) & 0x3f);
		this.bottom = (this.bottom & 0x3f) | (temp << 6);
	}
}

function initShapePruning(t: ShapeTables, prun: Int8Array, done: number, wcaMetric: boolean) {
	let done0 = 0;
	let depth = -1;
	while (done !== done0) {
		done0 = done;
		++depth;
		for (let i = 0; i < N_SHAPES * 2; i++) {
			if (prun[i] !== depth) {
				continue;
			}

			const twisted = t.twistMove[i];
			if (prun[twisted] === -1) {
				++done;
				prun[twisted] = depth + 1;
			}

			if (!wcaMetric) {
				for (const table of [t.topMove, t.bottomMove]) {
					for (let m = 0, inc = 0, idx = i; m !== 12; m += inc) {
						idx = table[idx];
						inc = idx & 0xf;
						idx >>= 4;
						if (prun[idx] === -1) {
							++done;
							prun[idx] = depth + 1;
						}
					}
				}
				continue;
			}

			for (let m = 0, inc = 0, idx = i; m !== 12; m += inc) {
				idx = t.topMove[idx];
				inc = idx & 0xf;
				idx >>= 4;
				for (let m2 = 0, inc2 = 0, idx2 = idx; m2 !== 12; m2 += inc2) {
					idx2 = t.bottomMove[idx2];
					inc2 = idx2 & 0xf;
					idx2 >>= 4;
					if (prun[idx2] === -1) {
						++done;
						prun[idx2] = depth + 1;
					}
				}
			}
		}
	}
}

function initShapes(): ShapeTables {
	if (shapeTables) {
		return shapeTables;
	}

	const t: ShapeTables = {
		shapeIdx: new Int32Array(N_SHAPES),
		shapePrun: new Int8Array(N_SHAPES * 2).fill(-1),
		shapePrunOpt: new Int8Array(N_SHAPES * 2).fill(-1),
		topMove: new Int32Array(N_SHAPES * 2),
		bottomMove: new Int32Array(N_SHAPES * 2),
		twistMove: new Int32Array(N_SHAPES * 2),
	};
	shapeTables = t;

	let count = 0;
	for (let i = 0; i < 13 * 13 * 13 * 13; i++) {
		const dr = HALF_LAYERS[i % 13];
		const dl = HALF_LAYERS[Math.floor(i / 13) % 13];
		const ur = HALF_LAYERS[Math.floor(i / 169) % 13];
		const ul = HALF_LAYERS[Math.floor(i / 2197)];
		const value = (ul << 18) | (ur << 12) | (dl << 6) | dr;
		if (bitCount(value) === 16) {
			t.shapeIdx[count++] = value;
		}
	}

	const s = new Shape(t);
	for (let i = 0; i < N_SHAPES * 2; i++) {
		s.setIdx(i);
		t.topMove[i] = s.topMove();
		t.topMove[i] |= s.getIdx() << 4;
		s.setIdx(i);
		t.bottomMove[i] = s.bottomMove();
		t.bottomMove[i] |= s.getIdx() << 4;
		s.setIdx(i);
		s.twistMove();
		t.twistMove[i] = s.getIdx();
	}

	t.shapePrun[getShape2Idx(0x0db66db)] = 0;
	t.shapePrun[getShape2Idx(0x1db6db6)] = 0;
	t.shapePrun[getShape2Idx(0x16db6db)] = 0;
	t.shapePrun[getShape2Idx(0x06dbdb6)] = 0;
	t.shapePrunOpt[new Square1Cube().getShapeIdx()] = 0;
	initShapePruning(t, t.shapePrun, 4, false);
	initShapePruning(t, t.shapePrunOpt, 1, true);

	return t;
}

function initSquares(): SquareTables {
	if (squareTables) {
		return squareTables;
	}

	const t: SquareTables = {
		squarePrun: new Int8Array(N_PERMS * 2).fill(-1),
		twistMove: new Uint16Array(N_PERMS),
		topMove: new Uint16Array(N_PERMS),
		bottomMove: new Uint16Array(N_PERMS),
	};

	const pos = new Array<number>(8).fill(0);
	let temp: number;
	for (let i = 0; i < N_PERMS; i++) {
		set8Perm(pos, i);
		temp = pos[2];
		pos[2] = pos[4];
		pos[4] = temp;
		temp = pos[3];
		pos[3] = pos[5];
		pos[5] = temp;
		t.twistMove[i] = get8Perm(pos);

		set8Perm(pos, i);
		temp = pos[0];
		pos[0] = pos[1];
		pos[1] = pos[2];
		pos[2] = pos[3];
		pos[3] = temp;
		t.topMove[i] = get8Perm(pos);

		set8Perm(pos, i);
		temp = pos[4];
		pos[4] = pos[5];
		pos[5] = pos[6];
		pos[6] = pos[7];
		pos[7] = temp;
		t.bottomMove[i] = get8Perm(pos);
	}

	const prun = t.squarePrun;
	prun[0] = 0;
	let depth = 0;
	let done = 1;
	while (done < N_PERMS * 2) {
		const inv = depth >= 11;
		const find = inv ? -1 : depth;
		const check = inv ? depth : -1;
		++depth;

		for (let i = 0; i < N_PERMS * 2; i++) {
			if (prun[i] !== find) {
				continue;
			}

			let perm = i >> 1;
			const ml = i & 1;
			let idx = (t.twistMove[perm] << 1) | (1 - ml);
			if (prun[idx] === check) {
				++done;
				prun[inv ? i : idx] = depth;
				if (inv) {
					continue;
				}
			}

			let filled = false;
			for (let m = 0; m < 4; m++) {
				perm = t.topMove[perm];
				idx = (perm << 1) | ml;
				if (prun[idx] === check) {
					++done;
					prun[inv ? i : idx] = depth;
					if (inv) {
						filled = true;
						break;
					}
				}
			}
			if (filled) {
				continue;
			}

			for (let m = 0; m < 4; m++) {
				perm = t.bottomMove[perm];
				idx = (perm << 1) | ml;
				if (prun[idx] === check) {
					++done;
					prun[inv ? i : idx] = depth;
					if (inv) {
						break;
					}
				}
			}
		}
	}

	squareTables = t;
	return t;
}

function count0xf(value: number): number {
	value &= value >> 1;
	value &= value >> 2;
	return bitCount(value & 0x11111111);
}

class Search {
	private move = new Array<number>(100).fill(0);
	private c = new Square1Cube();
	private d = new Square1Cube();
	private sq: SquareCoord = {
		edgePerm: 0,
		cornerPerm: 0,
		topEdgeFirst: false,
		botEdgeFirst: false,
		ml: 0,
	};
	private length1 = 0;
	private moveLength1 = 0;
	private maxLength2 = 0;
	private inverse = false;
	private solutionString: string | null = null;
	private shape = initShapes();
	private square = initSquares();

	solution(c: Square1Cube, inverse: boolean): string | null {
		this.c = c;
		this.inverse = inverse;
		this.solutionString = null;
		const shape = c.getShapeIdx();
		for (this.length1 = this.shape.shapePrun[shape]; this.length1 < 100; this.length1++) {
			this.maxLength2 = Math.min(31 - this.length1, 17);
			if (this.phase1(shape, this.shape.shapePrun[shape], this.length1, 0, -1)) {
				break;
			}
		}
		return this.solutionString;
	}

	solutionOpt(c: Square1Cube, maxLength: number): string | null {
		this.c = c;
		this.inverse = false;
		this.solutionString = null;
		const shape = c.getShapeIdx();
		const prun = this.shape.shapePrunOpt[shape];
		for (
			this.length1 = prun * PRUN_INC;
			this.length1 <= maxLength * PRUN_INC;
			this.length1 += PRUN_INC
		) {
			if (this.phase1Opt(shape, this.length1, 0, -1, 0)) {
				break;
			}
		}
		return this.solutionString;
	}

	private phase1Opt(
		shape: number,
		maxLength: number,
		depth: number,
		lastMove: number,
		lastTurns: number,
	): boolean {
		const balance =
			count0xf((lastTurns ^ ~0x000000) & 0xff00ff) -
			count0xf((lastTurns ^ ~0x666666) & 0xff00ff);
		if (balance < 0 || (balance === 0 && ((lastTurns >> 20) & 0xf) >= 6)) {
			return false;
		}

		if (maxLength >> 1 === 0) {
			this.moveLength1 = depth;
			if (this.isSolvedInPhase1()) {
				return true;
			}
			if (maxLength === 0) {
				return false;
			}
		}

		const t = this.shape;
		if (lastMove !== 0) {
			const shapex = t.twistMove[shape];
			const prun = t.shapePrunOpt[shapex];
			if (prun < maxLength >> 1) {
				this.move[depth] = 0;
				const nextMax = ((maxLength >> 1) - 1) * PRUN_INC;
				if (this.phase1Opt(shapex, nextMax, depth + 1, 0, lastTurns << 8)) {
					return true;
				}
			}
		}

		if (lastMove <= 0) {
			let shapex = shape;
			let m = 0;
			for (;;) {
				m += t.topMove[shapex];
				shapex = m >> 4;
				m &= 0xf;
				if (m >= 12) {
					break;
				}
				const prun = t.shapePrunOpt[shapex];
				if (prun * PRUN_INC > maxLength + PRUN_INC - 1) {
					break;
				} else if (prun * PRUN_INC < maxLength + PRUN_INC - 1) {
					this.move[depth] = m;
					if (this.phase1Opt(shapex, maxLength - 1, depth + 1, 1, lastTurns | (m << 4))) {
						return true;
					}
				}
			}
		}

		if (lastMove <= 1) {
			let shapex = shape;
			let m = 0;
			for (;;) {
				m += t.bottomMove[shapex];
				shapex = m >> 4;
				m &= 0xf;
				if (m >= 12) {
					break;
				}
				const prun = t.shapePrunOpt[shapex];
				if (prun * PRUN_INC > maxLength + PRUN_INC - 1) {
					break;
				} else if (prun * PRUN_INC < maxLength + PRUN_INC - 1) {
					this.move[depth] = -m;
					if (this.phase1Opt(shapex, maxLength - 1, depth + 1, 2, lastTurns | m)) {
						return true;
					}
				}
			}
		}

		return false;
	}

	private phase1(
		shape: number,
		prunValue: number,
		maxLength: number,
		depth: number,
		lastMove: number,
	): boolean {
		if (prunValue === 0 && maxLength < 4) {
			this.moveLength1 = depth;
			return maxLength === 0 && this.initPhase2();
		}

		const t = this.shape;
		if (lastMove !== 0) {
			const shapex = t.twistMove[shape];
			const prun = t.shapePrun[shapex];
			if (prun < maxLength) {
				this.move[depth] = 0;
				if (this.phase1(shapex, prun, maxLength - 1, depth + 1, 0)) {
					return true;
				}
			}
		}

		if (lastMove <= 0) {
			let m = 0;
			let shapex = shape;
			for (;;) {
				m += t.topMove[shapex];
				shapex = m >> 4;
				m &= 0xf;
				if (m >= 12) {
					break;
				}
				const prun = t.shapePrun[shapex];
				if (prun > maxLength) {
					break;
				} else if (prun < maxLength) {
					this.move[depth] = m;
					if (this.phase1(shapex, prun, maxLength - 1, depth + 1, 1)) {
						return true;
					}
				}
			}
		}

		if (lastMove <= 1) {
			let m = 0;
			let shapex = shape;
			for (;;) {
				m += t.bottomMove[shapex];
				shapex = m >> 4;
				m &= 0xf;
				if (m >= 6) {
					break;
				}
				const prun = t.shapePrun[shapex];
				if (prun > maxLength) {
					break;
				} else if (prun < maxLength) {
					this.move[depth] = -m;
					if (this.phase1(shapex, prun, maxLength - 1, depth + 1, 2)) {
						return true;
					}
				}
			}
		}

		return false;
	}

	private applyPhase1() {
		this.d.copy(this.c);
		for (let i = 0; i < this.moveLength1; i++) {
			this.d.doMove(this.move[i]);
		}
	}

	private isSolvedInPhase1(): boolean {
		this.applyPhase1();
		const solved = this.d.isSolved();
		if (solved) {
			this.solutionString = this.moveToString(this.moveLength1);
		}
		return solved;
	}

	private readSquare() {
		const d = this.d;
		const prm = new Array<number>(8).fill(0);
		for (let a = 0; a < 8; a++) {
			prm[a] = d.pieceAt(a * 3 + 1) >> 1;
		}
		this.sq.cornerPerm = get8Perm(prm);

		this.sq.topEdgeFirst = d.pieceAt(0) === d.pieceAt(1);
		let a = this.sq.topEdgeFirst ? 2 : 0;
		let b = 0;
		for (; b < 4; a += 3, b++) {
			prm[b] = d.pieceAt(a) >> 1;
		}

		this.sq.botEdgeFirst = d.pieceAt(12) === d.pieceAt(13);
		a = this.sq.botEdgeFirst ? 14 : 12;
		for (; b < 8; a += 3, b++) {
			prm[b] = d.pieceAt(a) >> 1;
		}
		this.sq.edgePerm = get8Perm(prm);
		this.sq.ml = d.ml;
	}

	private initPhase2(): boolean {
		this.applyPhase1();
		this.readSquare();

		const {edgePerm, cornerPerm, topEdgeFirst, botEdgeFirst, ml} = this.sq;
		const prun = Math.max(
			this.square.squarePrun[(edgePerm << 1) | ml],
			this.square.squarePrun[(cornerPerm << 1) | ml],
		);
		for (let i = prun; i < this.maxLength2; i++) {
			if (
				this.phase2(
					edgePerm,
					cornerPerm,
					topEdgeFirst,
					botEdgeFirst,
					ml,
					i,
					this.moveLength1,
					0,
				)
			) {
				this.solutionString = this.moveToString(i + this.moveLength1);
				return true;
			}
		}
		return false;
	}

	private moveToString(length: number): string {
		const outputMoves = new Array<number>(length);
		if (this.inverse) {
			for (let i = length - 1; i >= 0; i--) {
				const move = this.move[i];
				outputMoves[length - 1 - i] = move > 0 ? 12 - move : move < 0 ? -12 - move : move;
			}
		} else {
			for (let i = 0; i < length; i++) {
				outputMoves[i] = this.move[i];
			}
		}

		let s = '';
		let top = 0;
		let bottom = 0;
		for (let i = 0; i < length; i++) {
			const value = outputMoves[i];
			if (value > 0) {
				top = value > 6 ? value - 12 : value;
			} else if (value < 0) {
				bottom = -value > 6 ? -value - 12 : -value;
			} else {
				s += top === 0 && bottom === 0 ? ' / ' : `(${top},${bottom}) / `;
				top = 0;
				bottom = 0;
			}
		}
		if (top !== 0 || bottom !== 0) {
			s += `(${top},${bottom})`;
		}
		return s;
	}

	private phase2(
		edge: number,
		corner: number,
		topEdgeFirst: boolean,
		botEdgeFirst: boolean,
		ml: number,
		maxLength: number,
		depth: number,
		lastMove: number,
	): boolean {
		if (maxLength === 0 && !topEdgeFirst && botEdgeFirst) {
			return true;
		}

		const t = this.square;
		const prun = t.squarePrun;

		if (lastMove !== 0 && topEdgeFirst === botEdgeFirst) {
			const edgex = t.twistMove[edge];
			const cornerx = t.twistMove[corner];
			if (
				prun[(edgex << 1) | (1 - ml)] < maxLength &&
				prun[(cornerx << 1) | (1 - ml)] < maxLength
			) {
				this.move[depth] = 0;
				if (
					this.phase2(
						edgex,
						cornerx,
						topEdgeFirst,
						botEdgeFirst,
						1 - ml,
						maxLength - 1,
						depth + 1,
						0,
					)
				) {
					return true;
				}
			}
		}

		if (lastMove <= 0) {
			let topEdgeFirstx = !topEdgeFirst;
			let edgex = topEdgeFirstx ? t.topMove[edge] : edge;
			let cornerx = topEdgeFirstx ? corner : t.topMove[corner];
			let m = topEdgeFirstx ? 1 : 2;
			let prun1 = prun[(edgex << 1) | ml];
			let prun2 = prun[(cornerx << 1) | ml];
			while (m < 12 && prun1 <= maxLength) {
				if (prun1 < maxLength && prun2 < maxLength) {
					this.move[depth] = m;
					if (
						this.phase2(
							edgex,
							cornerx,
							topEdgeFirstx,
							botEdgeFirst,
							ml,
							maxLength - 1,
							depth + 1,
							1,
						)
					) {
						return true;
					}
				}
				topEdgeFirstx = !topEdgeFirstx;
				if (topEdgeFirstx) {
					edgex = t.topMove[edgex];
					prun1 = prun[(edgex << 1) | ml];
					m += 1;
				} else {
					cornerx = t.topMove[cornerx];
					prun2 = prun[(cornerx << 1) | ml];
					m += 2;
				}
			}
		}

		if (lastMove <= 1) {
			let botEdgeFirstx = !botEdgeFirst;
			let edgex = botEdgeFirstx ? t.bottomMove[edge] : edge;
			let cornerx = botEdgeFirstx ? corner : t.bottomMove[corner];
			let m = botEdgeFirstx ? 1 : 2;
			let prun1 = prun[(edgex << 1) | ml];
			let prun2 = prun[(cornerx << 1) | ml];
			while (m < (maxLength > 6 ? 6 : 12) && prun1 <= maxLength) {
				if (prun1 < maxLength && prun2 < maxLength) {
					this.move[depth] = -m;
					if (
						this.phase2(
							edgex,
							cornerx,
							topEdgeFirst,
							botEdgeFirstx,
							ml,
							maxLength - 1,
							depth + 1,
							2,
						)
					) {
						return true;
					}
				}
				botEdgeFirstx = !botEdgeFirstx;
				if (botEdgeFirstx) {
					edgex = t.bottomMove[edgex];
					prun1 = prun[(edgex << 1) | ml];
					m += 1;
				} else {
					cornerx = t.bottomMove[cornerx];
					prun2 = prun[(cornerx << 1) | ml];
					m += 2;
				}
			}
		}

		return false;
	}
}

function randomCube(random: Random): Square1Cube {
	const shape = initShapes().shapeIdx[random.int(N_SHAPES)];
	const cube = new Square1Cube();
	let corner = (0x01234567 << 1) | 0x11111111;
	let edge = 0x01234567 << 1;
	let nCorner = 8;
	let nEdge = 8;

	for (let i = 0; i < 24; i++) {
		if (((shape >> i) & 1) === 0) {
			const rnd = random.int(nEdge) << 2;
			cube.setPiece(23 - i, (edge >> rnd) & 0xf);
			const m = (1 << rnd) - 1;
			edge = (edge & m) + ((edge >> 4) & ~m);
			--nEdge;
		} else {
			const rnd = random.int(nCorner) << 2;
			cube.setPiece(23 - i, (corner >> rnd) & 0xf);
			cube.setPiece(22 - i, (corner >> rnd) & 0xf);
			const m = (1 << rnd) - 1;
			corner = (corner & m) + ((corner >> 4) & ~m);
			--nCorner;
			++i;
		}
	}
	cube.ml = random.int(2);
	return cube;
}

let search: Search | null = null;

export function generateSquare1(random: Random): {scramble: string; state: Square1Cube} {
	search = search ?? new Search();

	for (;;) {
		const state = randomCube(random);
		const scramble = search.solution(state, true);
		if (scramble === null) {
			throw new Error('No Square-1 scramble found');
		}

		if (search.solutionOpt(state, MIN_DISTANCE - 1) === null) {
			return {scramble: scramble.trim(), state};
		}
	}
}
