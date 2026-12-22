// One-dimensional board, indexed from the top left. The player is black.
;(() => {
  'use strict'

  const side = 15
  const indices = Array.from({ length: side * side }, (_, i) => i)
  const names = [
    '偷梁换柱', '顺手牵羊', '无中生有', '强行悔棋', '掀桌子', '移花接木',
    '装瞎', '修改规则', '遮挡视线', '时间暂停', '嘴炮攻击', '物理攻击'
  ]
  const pick = list => list[Math.floor(Math.random() * list.length)]
  const inside = (r, c) => r >= 0 && r < side && c >= 0 && c < side
  const lines = []
  // Build full rows, columns and diagonals once, without wrapping at the edge.
  for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
    for (const i of indices) {
      let r = Math.floor(i / side), c = i % side
      if (inside(r - dr, c - dc)) continue
      const line = []
      for (; inside(r, c); r += dr, c += dc) line.push(r * side + c)
      lines.push(line)
    }
  }

  function win(board, player, neededLength = 5) {
    for (const line of lines) {
      let run = 0
      for (let j = 0; j < line.length; j++) {
        run = board[line[j]] === player ? run + 1 : 0
        if (run < neededLength) continue
        let end = j + 1
        while (end < line.length && board[line[end]] === player) end++
        return line.slice(j + 1 - run, end)
      }
    }
    return []
  }

  const segments = new Map()
  function runsOf(n) {
    if (!segments.has(n)) {
      const runs = []
      for (const line of lines) {
        for (let j = n; j <= line.length; j++) runs.push(line.slice(j - n, j))
      }
      segments.set(n, runs)
    }
    return segments.get(n)
  }

  // A segment with two vacancies gives a forcing move. Two different reply
  // points make a fork, even if both of them are on the same line.
  function evaluate(board, player, target) {
    const value = new Float64Array(indices.length)
    const reply = new Int16Array(indices.length).fill(-1)
    for (const run of runsOf(target)) {
      let stones = 0, holes = 0, sum = 0
      for (const i of run) {
        if (!board[i]) { holes++; sum += i }
        else if (board[i] === player) stones++
        else break
      }
      if (!stones || !holes || stones + holes !== target) continue
      const weight = [0, 0, 1600, 55, 4, 1][holes] || 0
      for (const i of run) {
        if (board[i]) continue
        if (holes === 1) {
          value[i] = 10000000
          continue
        }
        value[i] += weight
        if (holes === 2) {
          const other = sum - i
          if (reply[i] === -1) reply[i] = other
          else if (reply[i] >= 0 && reply[i] !== other) {
            value[i] += 100000
            reply[i] = -2
          }
        }
      }
    }
    return value
  }

  function rank(board, neededLength = 5) {
    const attack = evaluate(board, 2, 5)
    const defend = evaluate(board, 1, neededLength)
    const legal = indices.filter(i => !board[i])
    const score = new Float64Array(indices.length)
    for (const i of legal) {
      const distance = (i % side - 7) ** 2 + (Math.floor(i / side) - 7) ** 2
      score[i] = attack[i] * 1.2 + defend[i] - distance * 0.025 + Math.random() * 0.02
    }
    return legal.sort((a, b) => score[b] - score[a])
  }

  function shuffle(board) {
    if (board.every(p => p === board[0])) return
    const before = board.slice()
    for (let t = 0; t < 12; t++) {
      for (let i = board.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        const temp = board[i]
        board[i] = board[j]
        board[j] = temp
      }
      if (board.some((p, i) => p !== before[i]) && !win(board, 1).length && !win(board, 2).length) return
    }
    if (board.every((p, i) => p === before[i])) {
      const j = board.findIndex(p => p !== before[0])
      board[0] = board[j]
      board[j] = before[0]
    }
  }

  function cheat(id, board, history = []) {
    const before = board.slice()
    const black = indices.filter(i => board[i] === 1)
    const free = indices.filter(i => !board[i])
    const recent = [...new Set(history.slice().reverse())].filter(i => board[i])
    const lastBlack = recent.find(i => board[i] === 1)
    const winning = win(board, 1)
    const target = recent.find(i => winning.includes(i)) ?? pick(winning) ?? lastBlack ?? pick(black)
    let text = '小柚没找到下手的机会。'
    switch (id) {
      case 0:
        if (target !== undefined) {
          board[target] = 2
          text = '一颗黑子被换成了白子！'
        }
        break
      case 1:
      case 6:
      case 11:
        if (target !== undefined) {
          board[target] = 0
          text = id === 6 ? '小柚不认输，还拿走了一颗黑子！'
            : id === 11 ? '小柚一锤砸碎了一颗黑子！' : '小柚偷走了一颗黑子！'
        }
        break
      case 2:
      case 9: {
        let extra = 0
        while (extra < (id === 2 ? 1 : 2) && extra < free.length && !win(board, 2).length) {
          board[rank(board)[0]] = 2
          extra++
        }
        if (extra) text = extra === 2 ? '小柚趁时间暂停多下了两颗白子！' : '小柚多下了一颗白子！'
        break
      }
      case 3: {
        const undo = recent.slice(0, 2)
        if (!undo.length && target !== undefined) undo.push(target)
        for (const i of undo) board[i] = 0
        if (undo.length) text = undo.length === 2 ? '小柚撤回了最近两步！' : '小柚撤回了上一步！'
        break
      }
      case 4:
        shuffle(board)
        if (board.some((p, i) => p !== before[i])) text = '棋子全被打乱了！'
        break
      case 5:
      case 8:
        if (target !== undefined && free.length) {
          // Keep the displaced stone away from promising black continuations.
          board[target] = 0
          const danger = evaluate(board, 1, 5)
          const safe = free.filter(i => danger[i] < 55)
          const to = pick(safe.length ? safe : free)
          board[to] = 1
          text = id === 8 ? '视线被挡住时，一颗黑子被挪走了！' : '小柚挪动了一颗黑子！'
        }
        break
      case 7:
        text = '新规则！黑棋要连成六子才算赢。'
        break
      case 10:
        text = pick(['这么慢，是在想怎么认输吗？', '别盯着我看呀，看看你的棋！', '我闭着眼睛都能赢你！'])
        break
    }
    return { text, cells: indices.filter(i => before[i] !== board[i]) }
  }

  window.Gomoku = { win, rank, cheat, names }
})();
