// plank-puzzle solver
// http://www.clickmazes.com/planks/new-planks66.htm
// rollup plank-puzzle-solver.js --format es | terser --output plank-puzzle-solver.min.js --module --ecma 2017 --format ascii_only --toplevel --compress drop_console=true --mangle --mangle-props keep_quoted,reserved=[_foo,bar_] --enclose document,Array,Math:document,Array,Math

import { plank_puzzle_levels_6x6 } from "./plank-puzzle-levels.js";
import { plank_puzzle_levels_6x6_addelete } from "./plank-puzzle-levels-addelete2.js";

plank_puzzle_levels_6x6.push(...plank_puzzle_levels_6x6_addelete);

class Point {
	/**
	 * Creates an instance of Point.
	 * @param {number} x
	 * @param {number} y
	 * @memberof Point
	 */
	constructor(x,y) {
		this.x = x;
		this.y = y;
	}
	/** @param {Point} p2 */
	distanceTo(p2) {
		return Math.sqrt((this.x - p2.x) ** 2 + (this.y - p2.y) ** 2);
	}
	/** @param {Point} p2 */
	equal(p2) {
		return this.x == p2.x && this.y == p2.y;
	}
	_toString() {
		return `${this.x},${this.y}`;
	}
}

class Edge {
	/**
	 * Creates an instance of Edge.
	 * @param {Point} p1
	 * @param {Point} p2
	 * @memberof Edge
	 */
	constructor(p1, p2) {
		this.p1 = p1;
		this.p2 = p2;
	}
	get isH() {
		return this.p1.y == this.p2.y;
	}
	get isV() {
		return this.p1.y == this.p2.y;
	}
	_toString() {
		let {p1, p2} = this;
		if (p1.x < p2.x || p1.y < p2.y) {
			return `${p1._toString()},${p2._toString()}`;
		} else {
			return `${p2._toString()},${p1._toString()}`;
		}
	}
	static fromString(str) {
		let ns = str.split(',').map(Number);
		let edge = new Edge(new Point(ns[0], ns[1]), new Point(ns[2], ns[3]));
		return edge;
	}
	/**
	 * @param {Edge} edge2
	 */
	equal(edge2) {
		let {p1, p2} = this;
		return edge2.containsPoint(p1) && edge2.containsPoint(p2);
	}
	/**
	 * @param {Point} point
	 */
	containsPoint(point) {
		return this.p1.equal(point) || this.p2.equal(point);
	}
	/**
	 * @param {Edge} edge2
	 */
	isConnectedWith(edge2) {
		let {p1, p2} = this;
		return edge2 != this && (edge2.containsPoint(p1) || edge2.containsPoint(p2));
	}
	get isH() {
		return this.p1.y == this.p2.y;
	}
	get isV() {
		return this.p1.x == this.p2.x;
	}
	get _size() {
		let {p1, p2} = this;
		return Math.abs(p1.x - p2.x + p1.y - p2.y);
	}
}

class Stick extends Edge {
	/**
	 * Creates an instance of Stick.
	 * @param {Point} p1
	 * @param {Point} p2
	 * @param {boolean} _active
	 * @memberof Stick
	 */
	constructor(p1, p2, _active = false) {
		super(p1, p2);
		this._active = _active;
		this._selected = false;
	}
	set p1(p) {
		super.p1 = p;
	}
	set p2(p) {
		super.p2 = p;
	}
	_toString() {
		return `${super._toString()},${+this._active}`;
	}
	static fromString(str) {
		let ns = str.split(',').map(Number);
		let stick = new Stick(new Point(ns[0], ns[1]), new Point(ns[2], ns[3]), ns[4] === 1);
		return stick;
	}
	/** @param {Edge} edge */
	static fromEdge(edge) {
		return new Stick(edge.p1, edge.p2);
	}
}

class MoveStep {
	/**
	 * Creates an instance of MoveStep.
	 * @param {Edge} oldPositionEdge
	 * @param {Edge} newPositionEdge
	 */
	constructor(oldPositionEdge, newPositionEdge) {
		this.oldPositionEdge = oldPositionEdge;
		this.newPositionEdge = newPositionEdge;
	}
	_toString() {
		return [this.oldPositionEdge, this.newPositionEdge].map(edge => {
			return [edge.p1.x, edge.p1.y, edge.p2.x, edge.p2.y];
		}).flat().map(Board.toChar).join('');
	}
	fromString(str) {
		let m = str.match(/^[0-9A-Z]{8}$/i);
		if (!m) {
			throw 'invalid step string';
		}
		let [x1, y1, x2, y2, x3, y3, x4, y4] = Array.from(str).map(Number);
		let oldPositionEdge = new Edge(new Point(x1, y1), new Point(x2, y2));
		let newPositionEdge = new Edge(new Point(x3, y3), new Point(x4, y4));
		return new MoveStep(oldPositionEdge, newPositionEdge);
	}
}

class Board {
	/**
	 * Creates an instance of Board.
	 * @param {number} width
	 * @param {number} height
	 * @param {Point[]} nodes
	 * @param {Point} start
	 * @param {Point} end
	 * @param {Edge[]} edges
	 * @param {Stick[]} sticks
	 * @memberof Board
	 */
	constructor(width, height, nodes, start, end, edges, sticks) {
		this.width = width;
		this.height = height;
		this.nodes = nodes;
		this.start = start;
		this.end = end;
		this.edges = edges;
		this.edgeFillState = {};
		this.sticks = sticks;
		this.setActiveStick(start);
		this.historyStates = [this.getStateString()];
		this.historyIndex = 0;
	}
	pushHistoryState(state = null) {
		state = state || this.getStateString();
		if (state == this.historyStates[this.historyIndex]) {
			return false;
		}
		this.historyStates.length = ++this.historyIndex;
		this.historyStates.push(state);
	}
	goHistory(offset = -1) {
		return this.gotoHistory(this.historyIndex + offset);
	}
	canGoHistory(offset = -1) {
		let index = this.historyIndex + offset;
		return !!this.historyStates[index];
	}
	gotoHistory(index = 0) {
		if (index < 0 || index >= this.historyStates.length || !this.historyStates[index]) {
			return null;
		}
		let stateString = this.historyStates[this.historyIndex = index];
		this.setStateString(stateString);
		return stateString;
	}
	/** @param {Point} p */
	setActiveStick(p) {
		for (const stick of this.sticks) {
			if (!stick._active && stick.containsPoint(p)) {
				stick._active = true;
				let p2 = p.equal(stick.p1) ? stick.p2 : stick.p1;
				this.setActiveStick(p2);
			}
		}
	}
	/** @param {Stick} stick */
	toggleStickSelected(stick) {
		if (stick._active) {
			this.sticks.forEach(s => {
				if (s != stick && s._selected) {
					s._selected = false;
				}
			});
			stick._selected = !stick._selected;
		}
	}
	hasStickAtEdge(edge) {
		for (const stick of this.sticks) {
			if (edge._size == stick._size && edge.equal(stick)) {
				return true;
			}
		}
		return false;
	}
	/**
	 * @param {Edge} edge1
	 * @param {Edge} edge2
	 */
	isEdgeCross(edge1, edge2) {
		if (edge1.isH === edge2.isH || edge1._size == 1 || edge2._size == 1) {
			return false;
		}
		let {p1, p2} = edge1;
		let {p1: p3, p2: p4} = edge2;
		if (edge1.isH) {
			return (p1.x - p3.x) * (p2.x - p3.x) < 0 && (p1.y - p3.y) * (p1.y - p4.y) < 0;
		}
		return (p1.y - p3.y) * (p2.y - p3.y) < 0 && (p1.x - p3.x) * (p1.x - p4.x) < 0;
	}
	isTargetOK() {
		return this.sticks.some(s => s.containsPoint(this.end));
	}
	/** @param {Edge[]} edges */
	tryMoveSelectedStickTo(edges) {
		let selectedStick = this.sticks.find(s => s._selected);
		if (!selectedStick) {
			return false;
		}
		edges = edges.filter(edge => edge._size == selectedStick._size && !this.hasStickAtEdge(edge));
		edges = edges.filter(edge => this.sticks.some(s => s._active && s.isConnectedWith(edge)));
		if (!edges.length) {
			return false;
		}
		for (const stick of this.sticks) {
			stick._active = false;
		}
		let edge = edges[0];
		selectedStick._selected = false;
		selectedStick.p1 = edge.p1;
		selectedStick.p2 = edge.p2;
		board.setActiveStick(edge.p1);
		return true;
	}
	getPossibleNextStates() {
		let activeSticks = this.sticks.filter(s => s._active);
		let states = [], statesMap = {};
		let actives = this.sticks.map(s => s._active);
		let restoreActive = () => this.sticks.forEach((s, i) => s._active = actives[i]);
		let clearActive = () => this.sticks.forEach(s => s._active = false);
		for (const stick of activeSticks) {
			let {p1, p2} = stick;
			let edges = this.edges.filter(e => e._size == stick._size && !this.hasStickAtEdge(e));
			edges = edges.filter(e => {
				for (const stick2 of activeSticks) {
					if (e.isConnectedWith(stick2)) {
						return true;
					}
				}
				return false;
			});
			edges = edges.filter(e => {
				for (const stick2 of this.sticks) {
					if (stick2 != stick && this.isEdgeCross(e, stick2)) {
						return false;
					}
				}
				return true;
			});
			if (edges.length > 0) {
				for (const edge of edges) {
					stick.p1 = edge.p1;
					stick.p2 = edge.p2;
					clearActive();
					board.setActiveStick(edge.p1);
					let st = board.getStateString();
					if (!statesMap[st]) {
						statesMap[st] = true;
						states.push(st);
					}
				}
				stick.p1 = p1;
				stick.p2 = p2;
				restoreActive();
			}
		}
		return states;
	}
	getStateString() {
		return this.sticks.sort((a, b) => {
			if (a._size != b._size) {
				return a._size - b._size;
			}
			return a._toString() < b._toString() ? -1 : 1;
		}).map(stick => stick._toString()).join('\n');
	}
	setStateString(stateString) {
		let sticks = stateString.split('\n').map(s => Stick.fromString(s));
		this.sticks = sticks;
	}
	/**
	 * 解析棍子
	 * @param {*} str 示例数据 "8600720030121363653454"
	 */
	static parsePositions(str) {
		let arr = Array.from(str).map(Board.toNum);
		let [width, height, sx, sy, ex, ey] = arr;
		let start = new Point(sx, sy), end = new Point(ex, ey);
		let sticks = [];
		for (let i = 6; i < arr.length - 3; i += 4) {
			let [x1, y1, x2, y2] = arr.slice(i, i + 4);
			sticks.push(new Stick(new Point(x1, y1), new Point(x2, y2), false));
		}
		return {width, height, start, end, sticks};
	}
	/**
	 * 解析节点
	 * @param {*} str 示例数据 "3036324541257314632353256"
	 */
	static parseNodes(str) {
		let nodes = [], i = 0, y = 0;
		let edges = [];
		let nodeCols = [];
		while (i < str.length - 1) {
			let n = Board.toNum(str[i]);
			for (let j = 0; j < n && i + 1 + j < str.length; j++) {
				let x = Board.toNum(str[i + 1 + j]);
				let node = new Point(x, y);
				nodes.push(node);
				if (!nodeCols[x]) {
					nodeCols[x] = [];
				}
				nodeCols[x].push(node);
				if (j > 0) {
					let edge = new Edge(nodes[nodes.length - 2], node);
					edges.push(edge);
				}
			}
			i += n + 1;
			y++;
		}
		for (const nodes2 of nodeCols) {
			if (nodes2 && nodes2.length > 1) {
				for (let i = 1; i < nodes2.length; i++) {
					let edge = new Edge(nodes2[i - 1], nodes2[i]);
					edges.push(edge);
				}
			}
		}
		return {nodes, edges};
	}
	static parseText2(strPositions, strNodes) {
		let {width, height, start, end, sticks} = Board.parsePositions(strPositions);
		let {nodes, edges} = Board.parseNodes(strNodes);
		return new Board(width, height, nodes, start, end, edges, sticks);
	}
	static CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
	static toNum(char) {
		return Board.CHARS.indexOf(char);
	}
	static toChar(num) {
		return Board.CHARS[num];
	}
	static targetType = {Node: 'node', Stick: 'stick', Edge: 'edge'};
	/**
	 * @param {CanvasRenderingContext2D} ctx
	 * @param {number} x
	 * @param {number} y
	 * @param {number} width
	 * @param {number} height
	 * @memberof Board
	 */
	initRenderConfig(ctx, x, y, width, height) {
		let {width: w, height: h} = this;
		let cellSize = Math.floor(Math.min(width / w, height / h));
		let nodeR = cellSize * 0.15;
		let stickSize = cellSize * 0.15;
		let lineWidth = 1;
		let offsetX = Math.floor(cellSize / 2) - lineWidth / 2, offsetY = offsetX;
		this.ctxConfig = {ctx, x, y, width, height, cellSize, nodeR, stickSize, lineWidth, offsetX, offsetY};
	}
	render() {
		let {width: w, height: h, nodes, start, end, sticks} = this;
		let {ctx, x, y, width, height, cellSize, nodeR, stickSize, lineWidth, offsetX, offsetY} = this.ctxConfig;
		ctx.save();
		ctx.clearRect(x, y, width, height);
		ctx.translate(offsetX, offsetY);
		let drawLine = (p1, p2) => {
			ctx.moveTo(p1.x * cellSize, p1.y * cellSize);
			ctx.lineTo(p2.x * cellSize, p2.y * cellSize);
		};
		/** @param {Stick} stick */
		let drawStick = stick => {
			ctx.strokeStyle = stick._active ? (stick._selected ? `rgba(${[0xFF,0xCB,0x0D,.3]})` : '#FFCB0D') : '#960';
			ctx.beginPath();
			drawLine(stick.p1, stick.p2);
			ctx.stroke();
			if (stick._selected) {
				// let lineWidth = lineWidth * 2;
				ctx.lineWidth = lineWidth;
				ctx.strokeStyle = '#FFC800';
				ctx.beginPath();
				let {x: x1, y: y1} = stick.p1;
				let {x: x2, y: y2} = stick.p2;
				let dx = 0, dy = 0;
				if (stick.isH) {
					dy = (stickSize / 2 - lineWidth / 2) / cellSize;
				} else {
					dx = (stickSize / 2 - lineWidth / 2) / cellSize;
				}
				drawLine({x: x1 + dx, y: y1 + dy}, {x: x2 + dx, y: y2 + dy});
				drawLine({x: x1 - dx, y: y1 - dy}, {x: x2 - dx, y: y2 - dy});
				ctx.stroke();
				ctx.strokeStyle = '#666';
				ctx.lineWidth = lineWidth;
				ctx.beginPath();
				drawLine(stick.p1, stick.p2);
				ctx.stroke();
				ctx.lineWidth = stickSize; // 恢复线宽设置
			}
		};
		let drawNode = node => {
			ctx.beginPath();
			ctx.ellipse(cellSize * node.x, cellSize * node.y, nodeR, nodeR, 0, 0, Math.PI * 2);
			ctx.fill();
			ctx.stroke();
		};

		ctx.strokeStyle = '#666';
		ctx.lineWidth = lineWidth;
		ctx.beginPath();
		for (let i = 1; i < w - 1; i++) {
			drawLine({x: i, y: 0}, {x: i, y: h - 1});
		}
		for (let i = 0; i < h; i++) {
			drawLine({x: 1, y: i}, {x: w - 2, y: i});
		}
		drawLine(start, {x: start.x + 1, y: start.y});
		drawLine(end, {x: end.x - 1, y: end.y});
		ctx.stroke();

		ctx.lineWidth = stickSize;
		for (const stick of sticks) {
			drawStick(stick);
		}

		ctx.strokeStyle = '#000';
		ctx.lineWidth = 2;
		ctx.fillStyle = '#03a9f4'; // #960
		for (const node of nodes) {
			if (!node.equal(start) && !node.equal(end)) {
				drawNode(node);
			}
		}
		ctx.fillStyle = '#f60';
		drawNode(start);
		ctx.fillStyle = '#6c6';
		drawNode(end);
		ctx.restore();
	}
	getTarget(ex, ey) {
		let {cellSize, nodeR, stickSize, offsetX, offsetY} = this.ctxConfig;
		let p = new Point(ex -= offsetX, ey -= offsetY);
		for (const node of this.nodes) {
			let p2 = new Point(node.x * cellSize, node.y * cellSize);
			if (p2.distanceTo(p) <= nodeR) {
				return {type: Board.targetType.Node, node};
			}
		}
		let isPintInEdgeArea = (point, edge, stickSize) => {
			let {p1, p2, isH} = edge;
			let minX = Math.min(p1.x, p2.x) * cellSize, minY = Math.min(p1.y, p2.y) * cellSize;
			let maxX = Math.max(p1.x, p2.x) * cellSize, maxY = Math.max(p1.y, p2.y) * cellSize;
			if (isH) {
				minY -= stickSize / 2;
				maxY += stickSize / 2;
			} else {
				minX -= stickSize / 2;
				maxX += stickSize / 2;
			}
			let {x, y} = point;
			return x >= minX && x <= maxX && y >= minY && y <= maxY;
		};
		for (const stick of this.sticks) {
			if (isPintInEdgeArea(p, stick, stickSize)) {
				return {type: Board.targetType.Stick, stick};
			}
		}
		let edges = [];
		for (const edge of this.edges) {
			if (isPintInEdgeArea(p, edge, stickSize * 2)) {
				edges.push(edge);
			}
		}
		if (edges.length) {
			return {type: Board.targetType.Edge, edges};
		}
		return null;
	}
}

/** @param {Board} board */
function solveBFS(board) {
	let initState = board.getStateString();
	if (board.isTargetOK()) {
		return {solved: true, stateCount: 1, solution: [initState], steps: 0};
	}
	let stateMap = {[initState]: null}; // state: fromState
	let queue = [[initState, 0]]; // state, depth
	let solved = false;
	let solvedState = '';
	let stateCount = 0;
	let solutionCount = 0;
	let solvedStateArray = [];
	const stateCountMax = 1e7;
	while (queue.length > 0) {
		let [fromState, fromDepth] = queue.shift();
		stateCount++;
		board.setStateString(fromState);
		if (board.isTargetOK()) {
			solved = true;
			solvedStateArray.push(fromState);
			solutionCount++;
			if (solutionCount > 1) {
				continue;
			}
			solvedState = fromState;
			// break;
			continue;
		}
		if (solved) {
			continue;
		}
		if (stateCount >= stateCountMax) {
			break;
		}
		let nextStates = board.getPossibleNextStates();
		for (const state of nextStates) {
			if (!stateMap.hasOwnProperty(state)) {
				stateMap[state] = fromState;
				queue.push([state, fromDepth + 1]);
			}
		}
	}
	board.setStateString(initState);
	if (solved) {
		solvedState = solvedStateArray[solvedStateArray.length * Math.random() | 0];
		let state = solvedState;
		let solution = [state];
		while (state != initState) {
			state = stateMap[state];
			solution.unshift(state);
		}
		let steps = solution.length - 1;
		// console.log({solved, stateCount, solution, steps});
		return {solved, stateCount, solution, steps, solutionCount};
	} else {
		console.log({solved, stateCount});
		return {solved, stateCount};
	}
}

/** @type {{()=>HTMLElement}} */
let $1 = (s, c) => (c||document).querySelector(s);

let strPositions = "8600720030121363653454";
let strNodes = "3036324541257314632353256";
let currLevelIndex = 18;
let usp = new URLSearchParams(location.search);
if (usp.has('p') && usp.has('n')) {
	strPositions = usp.get('p');
	strNodes = usp.get('n');
	$1('#level-number').textContent = usp.get('t') || '自定义';
}

let timer = 0;
let canvas = $1('canvas#plank-canvas');
let ctx = canvas.getContext('2d');
const EVT_CLICK = 'click';
const UI_STATE_ANIMATE = 'animate';
const UI_STATE_IDLE = 'idle';
let uiState = UI_STATE_IDLE;

/** @type {Board} */
let board;

let clearTimer = () => {
	if (timer) {
		clearInterval(timer);
		timer = 0;
	}
};
let updateUndoRedoButton = () => {
	let anim = uiState == UI_STATE_ANIMATE;
	$1('#btn-undo').disabled = anim || !board.canGoHistory(-1);
	$1('#btn-redo').disabled = anim || !board.canGoHistory(1);
	$1('#btn-reset').disabled = anim || !board.canGoHistory(-1);
};
let toggleUIState = (state) => {
	if (state == uiState) {
		return;
	}
	let buttons = document.querySelectorAll('button');
	if (state == UI_STATE_ANIMATE) {
		buttons.forEach(b => b.disabled = true);
	} else {
		buttons.forEach(b => b.disabled = false);
		updateUndoRedoButton();
	}
	uiState = state;
};
let doResize = () => {
	let bW = document.body.offsetWidth - 20;
	let w0 = 600, h0 = 450;
	let cw = canvas.offsetWidth, ch;
	let w = bW >= w0 ? w0 : bW;
	if (w != cw) {
		cw = w;
		ch = Math.round(h0 * w / w0);
		board.initRenderConfig(ctx, 0, 0, canvas.width = cw, canvas.height = ch);
		board.render();
	}
};

let initBoard = (positions, nodes) => {
	clearTimer();
	strPositions = positions;
	strNodes = nodes;
	board = Board.parseText2(strPositions, strNodes);
	board.initRenderConfig(ctx, 0, 0, canvas.width, canvas.height);
	board.render();
	updateUndoRedoButton();
};

let goLevel = (offset) => {
	let levelIndex = (currLevelIndex + offset) % plank_puzzle_levels_6x6.length;
	if (levelIndex < 0) {
		levelIndex += plank_puzzle_levels_6x6.length;
	}
	let level = plank_puzzle_levels_6x6[levelIndex];
	if (!level) {
		return;
	}
	currLevelIndex = levelIndex;
	initBoard(level.positions, level.nodes);
	$1('#level-number').textContent = (currLevelIndex + 1) + '/' + plank_puzzle_levels_6x6.length + ' ' + (level['name']||'');
};
let prevLevel = () => goLevel(-1);
let nextLevel = () => goLevel(+1);

let alert = (msg) => {
	$1('.msg').classList.toggle('visible', true);
	$1('.msg .msg-content').textContent = msg;
};

let showSuccess = () => setTimeout(()=>alert('You win!'),1);
let listen = (target, ...args) => target.addEventListener(...args);

listen(canvas, EVT_CLICK, e => {
	if (mode == MODE_EDIT) {
		editorClick(e.offsetX, e.offsetY);
		return;
	}
	clearTimer();
	if (uiState == UI_STATE_ANIMATE) {
		toggleUIState(UI_STATE_IDLE);
		return;
	}
	let ex = e.offsetX, ey = e.offsetY;
	let target = board.getTarget(ex, ey);
	console.log(target);
	if (!target) {
		return;
	}
	switch (target.type) {
		case Board.targetType.Stick: {
			let {stick} = target;
			if (stick._active) {
				board.toggleStickSelected(stick);
				board.render();
			}
			break;
		}
		case Board.targetType.Edge: {
			if (board.tryMoveSelectedStickTo(target.edges)) {
				board.render();
				board.pushHistoryState();
				updateUndoRedoButton();
				if (board.isTargetOK()) {
					showSuccess();
				}
			}
			break;
		}
		default:
			break;
	}
});

listen($1('.msg .msg-btn-ok'), EVT_CLICK, e => {
	$1('.msg').classList.toggle('visible', false);
});

listen($1('#btn-solve'), EVT_CLICK, e => {
	clearTimer();
	let re = solveBFS(board);
	console.log(re);
	if (re.solved) {
		let i = 0;
		let historyIndexOld = board.historyIndex;
		for (const stateString of re.solution) {
			board.pushHistoryState(stateString);
		}
		// 禁用其它按钮
		toggleUIState(UI_STATE_ANIMATE);
		timer = setInterval(() => {
			if (i >= re.solution.length) {
				clearTimer();
				toggleUIState(UI_STATE_IDLE);
				updateUndoRedoButton();
				return;
			}
			board.gotoHistory(historyIndexOld + ++i);
			board.render();
		}, 1000);
	} else {
		alert('solve failed');
	}
});

listen($1('#btn-reset'), EVT_CLICK, e => {
	clearTimer();
	board.gotoHistory(0) && board.render();
	updateUndoRedoButton();
});
listen($1('#btn-undo'), EVT_CLICK, e => {
	board.goHistory(-1) && board.render();
	updateUndoRedoButton();
});
listen($1('#btn-redo'), EVT_CLICK, e => {
	board.goHistory(1) && board.render();
	updateUndoRedoButton();
});
listen(document, 'keyup', e => {
	if (mode == MODE_PLAY && uiState == UI_STATE_IDLE && !e.ctrlKey && !e.shiftKey && !e.altKey && !e.metaKey) {
		if (e.key == 'ArrowLeft') {
			$1('#btn-undo').click();
		} else if (e.key == 'ArrowRight') {
			$1('#btn-redo').click();
		}
	}
});
listen(window, 'resize', doResize);

listen($1('#btn-prev-level'), EVT_CLICK, prevLevel);
listen($1('#btn-next-level'), EVT_CLICK, nextLevel);

if (usp.has('p') && usp.has('n')) {
	$1('#level-number').textContent = usp.get('t') || 'Customized';
} else {
	$1('#level-number').textContent = (currLevelIndex + 1) + '/' + plank_puzzle_levels_6x6.length + ' ' + (plank_puzzle_levels_6x6[currLevelIndex]['name']||'');
}

initBoard(strPositions, strNodes);
doResize();

// ===================== Level editor =====================
const MODE_PLAY = 'play', MODE_EDIT = 'edit';
let mode = MODE_PLAY;
let editorTool = 'node';
let pendingStickPoint = null;
/** @type {{w:number,h:number,start:Point,end:Point,rows:number[][],sticks:{x1:number,y1:number,x2:number,y2:number}[],undoStack:string[]}} */
let editor = null;
const LS_KEY = 'plank-custom-levels';
const EDITOR_SIZE_MAX = 9;

let newEditor = (w = 6, h = 6) => ({w, h, start: null, end: null, rows: [], sticks: [], undoStack: []});
let clamp = (n, min, max) => Math.min(max, Math.max(min, n));
let canonStick = (x1, y1, x2, y2) => (x1 > x2 || y1 > y2) ? {x1: x2, y1: y2, x2: x1, y2: y1} : {x1, y1, x2, y2};
let stickKey = s => `${s.x1},${s.y1},${s.x2},${s.y2}`;
let stickContainsPoint = (s, p) => s.x1 == s.x2
	? (p.x == s.x1 && p.y >= Math.min(s.y1, s.y2) && p.y <= Math.max(s.y1, s.y2))
	: (p.y == s.y1 && p.x >= Math.min(s.x1, s.x2) && p.x <= Math.max(s.x1, s.x2));

// 节点按行存储：同一行（列）中相邻的两个节点会连成一条可落棍的边。
// 与关卡数据 nodes 字符串的编码一致：每行为「数量 + 按 x 升序的坐标」，序列化时统一去重排序
let addXToRow = (xs, x) => {
	let i = xs.findIndex(v => v > x);
	xs.splice(i < 0 ? xs.length : i, 0, x);
};
let addNodeToRow = (ed, x, y) => {
	if (!ed.rows[y]) {
		ed.rows[y] = [];
	}
	if (!ed.rows[y].includes(x)) {
		addXToRow(ed.rows[y], x);
	}
};
let hasNodeAt = (ed, x, y) => !!ed.rows[y] && ed.rows[y].includes(x);
let delNodeAt = (ed, x, y) => {
	if (ed.rows[y]) {
		ed.rows[y] = ed.rows[y].filter(v => v != x);
	}
	// 同时移除连接在该节点上的棍子，避免出现端点没有节点的棍子
	ed.sticks = ed.sticks.filter(s => !((s.x1 == x && s.y1 == y) || (s.x2 == x && s.y2 == y)));
};
let nodeCount = ed => ed.rows.reduce((n, xs) => n + (xs ? xs.length : 0), 0);
let isStartEndAt = (ed, x, y) => (ed.start && ed.start.x == x && ed.start.y == y) || (ed.end && ed.end.x == x && ed.end.y == y);
// (x,y) 处是否有节点（节点行中的节点，或作为强制节点的起点/终点）
let hasNodeOrPointAt = (ed, x, y) => hasNodeAt(ed, x, y) || isStartEndAt(ed, x, y);
// 棍子中间（非端点）是否有节点：不允许一根棍子跨过中间的节点
let nodesInStickMiddle = (ed, s) => {
	if (s.x1 == s.x2) {
		for (let y = Math.min(s.y1, s.y2) + 1; y < Math.max(s.y1, s.y2); y++) {
			if (hasNodeOrPointAt(ed, s.x1, y)) {
				return true;
			}
		}
		return false;
	}
	for (let x = Math.min(s.x1, s.x2) + 1; x < Math.max(s.x1, s.x2); x++) {
		if (hasNodeOrPointAt(ed, x, s.y1)) {
			return true;
		}
	}
	return false;
};
// 某点是否位于某根棍子的中间
let pointInStickMiddle = (s, x, y) => s.x1 == s.x2
	? (x == s.x1 && y > Math.min(s.y1, s.y2) && y < Math.max(s.y1, s.y2))
	: (y == s.y1 && x > Math.min(s.x1, s.x2) && x < Math.max(s.x1, s.x2));
let nodeInStickMiddle = (ed, x, y) => ed.sticks.some(s => pointInStickMiddle(s, x, y));

let editorSnapshot = ed => JSON.stringify({w: ed.w, h: ed.h, start: ed.start, end: ed.end, rows: ed.rows, sticks: ed.sticks});
let editorPushUndo = ed => {
	ed.undoStack.push(editorSnapshot(ed));
	if (ed.undoStack.length > 200) {
		ed.undoStack.shift();
	}
};
let editorUndo = () => {
	if (!editor || !editor.undoStack.length) {
		return;
	}
	let st = JSON.parse(editor.undoStack.pop());
	editor = {
		w: st.w, h: st.h,
		start: st.start && new Point(st.start.x, st.start.y),
		end: st.end && new Point(st.end.x, st.end.y),
		rows: st.rows,
		sticks: st.sticks,
		undoStack: editor.undoStack
	};
	pendingStickPoint = null;
	renderEditor();
};

/** 序列化为与关卡数据相同的 positions/nodes 字符串（start/end 也会作为节点写入） */
function editorSerialize(ed) {
	let {toChar} = Board;
	let start = ed.start || new Point(0, 0);
	let end = ed.end || new Point(ed.w - 1, ed.h - 1);
	let positions = toChar(ed.w) + toChar(ed.h) + toChar(start.x) + toChar(start.y) + toChar(end.x) + toChar(end.y)
		+ ed.sticks.map(s => toChar(s.x1) + toChar(s.y1) + toChar(s.x2) + toChar(s.y2)).join('');
	// start/end 必须落在节点上，否则边无法连接到起点/终点，棍子可能永远到不了终点
	let rows = ed.rows.map(xs => xs ? xs.slice() : []);
	let ensureNode = p => {
		if (!p) {
			return;
		}
		let xs = rows[p.y] || (rows[p.y] = []);
		if (!xs.includes(p.x)) {
			xs.push(p.x);
		}
	};
	ensureNode(start);
	ensureNode(end);
	let lastY = -1;
	rows.forEach((xs, y) => {
		if (xs && xs.length) {
			lastY = y;
		}
	});
	let nodes = '';
	for (let y = 0; y <= lastY; y++) {
		// 规范化：去重并按 x 升序，与原关卡数据的编码方式一致
		let xs = [...new Set(rows[y] || [])].sort((a, b) => a - b);
		nodes += toChar(xs.length) + xs.map(x => toChar(x)).join('');
	}
	return {positions, nodes};
}

/** 从 positions/nodes 字符串导入编辑器状态 */
function editorImport(positions, nodes) {
	let ed = newEditor();
	let p = Board.parsePositions(positions);
	ed.w = p.width;
	ed.h = p.height;
	ed.start = p.start;
	ed.end = p.end;
	ed.sticks = p.sticks.map(s => canonStick(s.p1.x, s.p1.y, s.p2.x, s.p2.y));
	// 节点按行存储（序列化时会统一排序去重）
	for (const node of Board.parseNodes(nodes).nodes) {
		if (!ed.rows[node.y]) {
			ed.rows[node.y] = [];
		}
		ed.rows[node.y].push(node.x);
	}
	return ed;
}

function editorValidate(ed) {
	if (!ed.start) {
		return 'Please set the start point first (tool: Start).';
	}
	if (!ed.end) {
		return 'Please set the end point first (tool: End).';
	}
	if (ed.start.equal(ed.end)) {
		return 'Start and end cannot be the same point.';
	}
	if (!ed.sticks.length) {
		return 'Please add at least one stick (tool: Stick).';
	}
	if (!ed.sticks.some(s => stickContainsPoint(s, ed.start))) {
		return 'No stick at the start point, the puzzle cannot start.';
	}
	// 终点必须位于某条边（或初始棍子）上，否则任何棍子都无法覆盖终点
	let {positions, nodes} = editorSerialize(ed);
	let b = Board.parseText2(positions, nodes);
	let onEdge = (edge, p) => edge.isH
		? (edge.p1.y == p.y && p.x >= Math.min(edge.p1.x, edge.p2.x) && p.x <= Math.max(edge.p1.x, edge.p2.x))
		: (edge.p1.x == p.x && p.y >= Math.min(edge.p1.y, edge.p2.y) && p.y <= Math.max(edge.p1.y, edge.p2.y));
	if (!b.edges.some(edge => onEdge(edge, ed.end))
		&& !b.sticks.some(s => stickContainsPoint(canonStick(s.p1.x, s.p1.y, s.p2.x, s.p2.y), ed.end))) {
		return 'No stick can ever reach the end point: add nodes so that an edge passes through it.';
	}
	return '';
}

/** 用编辑器当前状态构造 Board 并渲染（与试玩时看到的完全一致） */
function renderEditor() {
	let {positions, nodes} = editorSerialize(editor);
	board = Board.parseText2(positions, nodes);
	board.initRenderConfig(ctx, 0, 0, canvas.width, canvas.height);
	board.render();
	// 编辑辅助：淡显由节点链成的边（可落棍的位置）
	{
		let {cellSize, offsetX, offsetY} = board.ctxConfig;
		ctx.save();
		ctx.translate(offsetX, offsetY);
		ctx.strokeStyle = '#00000026';
		ctx.lineWidth = Math.max(1, cellSize * 0.04);
		ctx.beginPath();
		for (const edge of board.edges) {
			if (edge._size > 0) {
				ctx.moveTo(edge.p1.x * cellSize, edge.p1.y * cellSize);
				ctx.lineTo(edge.p2.x * cellSize, edge.p2.y * cellSize);
			}
		}
		ctx.stroke();
		ctx.restore();
	}
	// 棍子工具：高亮已选的起点和同行/同列的候选点
	if (editorTool == 'stick' && pendingStickPoint) {
		let {cellSize, nodeR, offsetX, offsetY} = board.ctxConfig;
		ctx.save();
		ctx.translate(offsetX, offsetY);
		ctx.lineWidth = 2;
		ctx.strokeStyle = '#e91e63';
		ctx.beginPath();
		ctx.ellipse(pendingStickPoint.x * cellSize, pendingStickPoint.y * cellSize, nodeR * 1.8, nodeR * 1.8, 0, 0, Math.PI * 2);
		ctx.stroke();
		ctx.strokeStyle = '#e91e6388';
		for (let y = 0; y < editor.rows.length; y++) {
			for (const x of editor.rows[y] || []) {
				if (x == pendingStickPoint.x || y == pendingStickPoint.y) {
					ctx.beginPath();
					ctx.ellipse(x * cellSize, y * cellSize, nodeR * 1.8, nodeR * 1.8, 0, 0, Math.PI * 2);
					ctx.stroke();
				}
			}
		}
		ctx.restore();
	}
	$1('#edit-w').value = editor.w;
	$1('#edit-h').value = editor.h;
	$1('#btn-edit-undo').disabled = !editor.undoStack.length;
	$1('#level-number').textContent = `Edit ${editor.w}x${editor.h}`
		+ `  S:${editor.start ? `(${editor.start.x},${editor.start.y})` : '-'}`
		+ `  E:${editor.end ? `(${editor.end.x},${editor.end.y})` : '-'}`
		+ `  nodes:${nodeCount(editor)}  sticks:${editor.sticks.length}`;
}

/** 编辑模式下的画布点击 */
function editorClick(ex, ey) {
	let ed = editor;
	let {cellSize, offsetX, offsetY} = board.ctxConfig;
	let gx = Math.round((ex - offsetX) / cellSize), gy = Math.round((ey - offsetY) / cellSize);
	if (gx < 0 || gx >= ed.w || gy < 0 || gy >= ed.h) {
		return;
	}
	let isStartOrEnd = isStartEndAt(ed, gx, gy);
	switch (editorTool) {
		case 'node': {
			if (isStartOrEnd) {
				return; // start/end 固定带节点，先切换到 Start/End 工具移动它们
			}
			if (!hasNodeAt(ed, gx, gy) && nodeInStickMiddle(ed, gx, gy)) {
				alert('A node cannot be placed in the middle of a stick.');
				return;
			}
			editorPushUndo(ed);
			if (hasNodeAt(ed, gx, gy)) {
				delNodeAt(ed, gx, gy);
			} else {
				addNodeToRow(ed, gx, gy);
			}
			break;
		}
		case 'start':
		case 'end': {
			if (!hasNodeAt(ed, gx, gy) && nodeInStickMiddle(ed, gx, gy)) {
				alert('Start/end point cannot be placed in the middle of a stick.');
				return;
			}
			editorPushUndo(ed);
			if (editorTool == 'start') {
				ed.start = new Point(gx, gy);
			} else {
				ed.end = new Point(gx, gy);
			}
			// start/end 需要落在节点上（边才能连接到起点/终点），自动补节点
			addNodeToRow(ed, gx, gy);
			break;
		}
		case 'stick': {
			// 两次点击确定一根棍子的两个端点（自动吸附到网格点）
			if (!pendingStickPoint) {
				pendingStickPoint = new Point(gx, gy);
				break;
			}
			if (pendingStickPoint.x == gx && pendingStickPoint.y == gy) {
				pendingStickPoint = null;
				break;
			}
			if (pendingStickPoint.x != gx && pendingStickPoint.y != gy) {
				alert('Stick must be horizontal or vertical.');
				break;
			}
			let stick = canonStick(pendingStickPoint.x, pendingStickPoint.y, gx, gy);
			pendingStickPoint = null;
			let index = ed.sticks.findIndex(s => stickKey(s) == stickKey(stick));
			if (index >= 0) {
				editorPushUndo(ed);
				ed.sticks.splice(index, 1);
				break;
			}
			let stickObj = new Stick(new Point(stick.x1, stick.y1), new Point(stick.x2, stick.y2));
			let crossStick = ed.sticks.find(s => board.isEdgeCross(stickObj, new Stick(new Point(s.x1, s.y1), new Point(s.x2, s.y2))));
			if (crossStick) {
				alert('Sticks cannot cross each other.');
				break;
			}
			if (nodesInStickMiddle(ed, stick)) {
				alert('A stick cannot pass through nodes in its middle.');
				break;
			}
			if (nodeInStickMiddle(ed, stick.x1, stick.y1) || nodeInStickMiddle(ed, stick.x2, stick.y2)) {
				alert('Stick endpoints cannot be in the middle of another stick.');
				break;
			}
			editorPushUndo(ed);
			ed.sticks.push(stick);
			// 端点必须落在节点上，缺少的自动补节点
			addNodeToRow(ed, stick.x1, stick.y1);
			addNodeToRow(ed, stick.x2, stick.y2);
			break;
		}
		case 'erase': {
			let index = ed.sticks.findIndex(s => stickContainsPoint(s, new Point(gx, gy)));
			if (index >= 0) {
				editorPushUndo(ed);
				ed.sticks.splice(index, 1);
				break;
			}
			if (isStartOrEnd) {
				// 起点/终点不能被擦除（它们会作为节点强制保留在关卡数据里），移动请用 Start/End 工具
				alert('Start/end point cannot be erased. Use the Start/End tool to move it.');
				return;
			}
			if (hasNodeAt(ed, gx, gy)) {
				editorPushUndo(ed);
				delNodeAt(ed, gx, gy);
			}
			break;
		}
	}
	renderEditor();
}

let getSavedLevels = () => {
	try {
		return JSON.parse(localStorage.getItem(LS_KEY)) || [];
	} catch (e) {
		return [];
	}
};
let setSavedLevels = list => localStorage.setItem(LS_KEY, JSON.stringify(list));
let escapeHtml = s => s.replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
let refreshSavedSelect = () => {
	let list = getSavedLevels();
	$1('#edit-saved').innerHTML = '<option value="">-- saved levels --</option>'
		+ list.map((l, i) => `<option value="${i}">${escapeHtml(l.name)}</option>`).join('');
};

let setMode = m => {
	mode = m;
	$1('#editor-bar').hidden = m != MODE_EDIT;
	$1('#btn-edit').textContent = m == MODE_EDIT ? 'Play' : 'Edit';
	for (const id of ['#btn-solve', '#btn-reset', '#btn-undo', '#btn-redo', '#btn-prev-level', '#btn-next-level']) {
		$1(id).disabled = m == MODE_EDIT;
	}
	if (m == MODE_EDIT) {
		clearTimer();
		// 导入当前关卡，可在其基础上修改
		editor = editorImport(strPositions, strNodes);
		pendingStickPoint = null;
		renderEditor();
	} else {
		updateUndoRedoButton();
		if (board) {
			board.render();
		}
	}
};

let startTestPlay = () => {
	let err = editorValidate(editor);
	if (err) {
		alert(err);
		return false;
	}
	let {positions, nodes} = editorSerialize(editor);
	initBoard(positions, nodes);
	setMode(MODE_PLAY);
	$1('#level-number').textContent = 'Test: ' + ($1('#edit-name').value.trim() || 'custom level');
	return true;
};

listen($1('#btn-edit'), EVT_CLICK, () => {
	if (mode == MODE_EDIT) {
		startTestPlay(); // 编辑 -> 试玩
	} else {
		setMode(MODE_EDIT); // 试玩 -> 编辑（导入当前关卡）
	}
});
listen($1('#edit-tool'), 'change', e => {
	editorTool = e.target.value;
	pendingStickPoint = null;
	if (mode == MODE_EDIT) {
		renderEditor();
	}
});
let applyEditorSize = () => {
	let w = clamp(parseInt($1('#edit-w').value) || 6, 3, EDITOR_SIZE_MAX);
	let h = clamp(parseInt($1('#edit-h').value) || 6, 3, EDITOR_SIZE_MAX);
	editorPushUndo(editor);
	editor.w = w;
	editor.h = h;
	let inRange = (x, y) => x >= 0 && x < w && y >= 0 && y < h;
	editor.rows = editor.rows.slice(0, h).map(xs => (xs || []).filter(x => x < w));
	editor.sticks = editor.sticks.filter(s => inRange(s.x1, s.y1) && inRange(s.x2, s.y2));
	if (editor.start && !inRange(editor.start.x, editor.start.y)) {
		editor.start = null;
	}
	if (editor.end && !inRange(editor.end.x, editor.end.y)) {
		editor.end = null;
	}
	pendingStickPoint = null;
	renderEditor();
};
listen($1('#edit-w'), 'change', applyEditorSize);
listen($1('#edit-h'), 'change', applyEditorSize);
listen($1('#btn-edit-clear'), EVT_CLICK, () => {
	editorPushUndo(editor);
	let undoStack = editor.undoStack;
	let {start, end} = editor; // 清空时保留起点/终点位置
	editor = newEditor(editor.w, editor.h);
	editor.start = start;
	editor.end = end;
	editor.undoStack = undoStack;
	pendingStickPoint = null;
	renderEditor();
});
listen($1('#btn-edit-undo'), EVT_CLICK, editorUndo);
listen($1('#btn-edit-test'), EVT_CLICK, startTestPlay);

listen($1('#btn-edit-save'), EVT_CLICK, () => {
	let err = editorValidate(editor);
	if (err) {
		alert(err);
		return;
	}
	let name = $1('#edit-name').value.trim() || ('custom-' + (getSavedLevels().length + 1));
	let {positions, nodes} = editorSerialize(editor);
	let list = getSavedLevels();
	let level = {name, positions, nodes};
	let index = list.findIndex(l => l.name == name);
	if (index >= 0) {
		list[index] = level;
	} else {
		index = list.length;
		list.push(level);
	}
	setSavedLevels(list);
	refreshSavedSelect();
	$1('#edit-saved').value = String(index);
	alert(`Saved "${name}".`);
});

listen($1('#btn-edit-load'), EVT_CLICK, () => {
	let i = $1('#edit-saved').value;
	if (i === '') {
		alert('Choose a saved level first.');
		return;
	}
	let level = getSavedLevels()[+i];
	if (!level) {
		return;
	}
	try {
		editorPushUndo(editor);
		editor = editorImport(level.positions, level.nodes);
		$1('#edit-name').value = level.name;
		pendingStickPoint = null;
		renderEditor();
	} catch (e) {
		alert('Failed to load level: ' + e);
	}
});

listen($1('#btn-edit-del'), EVT_CLICK, () => {
	let i = $1('#edit-saved').value;
	if (i === '') {
		alert('Choose a saved level first.');
		return;
	}
	let list = getSavedLevels();
	if (!list[+i]) {
		return;
	}
	list.splice(+i, 1);
	setSavedLevels(list);
	refreshSavedSelect();
	alert('Deleted.');
});

listen($1('#btn-edit-copy'), EVT_CLICK, () => {
	let err = editorValidate(editor);
	if (err) {
		alert(err);
		return;
	}
	let {positions, nodes} = editorSerialize(editor);
	let name = $1('#edit-name').value.trim() || 'custom';
	let url = `${location.origin}${location.pathname}?p=${positions}&n=${nodes}&t=${encodeURIComponent(name)}`;
	if (navigator.clipboard && navigator.clipboard.writeText) {
		navigator.clipboard.writeText(url).then(
			() => alert('Share URL copied:\n' + url),
			() => alert('Copy this URL:\n' + url)
		);
	} else {
		alert('Copy this URL:\n' + url);
	}
});

refreshSavedSelect();
