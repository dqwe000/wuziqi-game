// Fixed high-DPI backing store. CSS is free to scale the square at any viewport.
window.makeBoard = function makeBoard(canvas, onPlay) {
  'use strict'
  const step = 50, size = 800, scale = 2, margin = (size - 14 * step) / 2
  const x = i => margin + (i % 15) * step
  const y = i => margin + Math.floor(i / 15) * step
  canvas.width = canvas.height = size * scale
  canvas.style.touchAction = 'none'
  if (canvas.tabIndex < 0) canvas.tabIndex = 0
  const ctx = canvas.getContext('2d', {alpha: false})
  ctx.scale(scale, scale)

  function layer(width) {
    const sheet = document.createElement('canvas')
    sheet.width = sheet.height = width * scale
    const c = sheet.getContext('2d')
    c.scale(scale, scale)
    return c
  }
  function circle(c, cx, cy, r, fill, stroke, width) {
    c.beginPath()
    c.arc(cx, cy, r, 0, 2 * Math.PI)
    if (fill) { c.fillStyle = fill; c.fill() }
    if (stroke) { c.lineWidth = width; c.strokeStyle = stroke; c.stroke() }
  }
  function stops(gradient, colors) {
    colors.forEach(([p, c]) => gradient.addColorStop(p, c))
    return gradient
  }

  // Keep the grain fixed from frame to frame, even when moving the pointer.
  function maple() {
    const c = layer(size)
    let seed = 716
    function rand() { seed = 48271 * seed % 2147483647; return seed / 2147483647 }
    c.fillStyle = stops(c.createLinearGradient(0, 0, 125, size), [
      [0,'#ffda9d'],[.19,'#ffca81'],[.45,'#ffd494'],[.68,'#f8b96f'],[.81,'#ffc883'],[1,'#eaa159']
    ])
    c.fillRect(0, 0, size, size)
    for (let i = 0; i < 5500; i++) {
      const a = rand() * 1240 - 440, b = rand() * size, l = rand() * 600
      const drift = Math.sin(b * .04) * 2
      c.strokeStyle = rand() < .5 ? '#a1470c13' : '#fffce028'
      c.lineWidth = .23 + rand() ** 4 * 2
      c.beginPath()
      c.moveTo(a, b)
      c.bezierCurveTo(a + l*.38, b + drift + rand()*2, a + l*.66, b - drift - rand()*4, a+l, b+rand()*2)
      c.stroke()
    }
    // Mitered edges with a warm shadow below the lower lip.
    for (const color of ['#fff9cb99','#81370065','#66290097','#ffe5a942']) {
      c.fillStyle = color
      c.beginPath()
      c.moveTo(0, 0); c.lineTo(size, 0); c.lineTo(size-13, 13); c.lineTo(13, 13)
      c.closePath()
      c.fill()
      c.translate(size, 0); c.rotate(Math.PI/2)
    }
    for (const [inset, color, width] of [[2,'#91400d',4],[5,'#ffd99c',2],[13,'#94440688',1.5],[15,'#ffffdf96',2]]) {
      c.strokeStyle = color
      c.lineWidth = width
      c.strokeRect(inset, inset, size-2*inset, size-2*inset)
    }
    c.strokeStyle = '#643416'
    c.lineWidth = 1.8
    c.beginPath()
    for (let k = 0; k < 15; k++) {
      c.moveTo(x(k), margin); c.lineTo(x(k), size - margin)
      c.moveTo(margin, y(15*k)); c.lineTo(size - margin, y(15*k))
    }
    c.stroke()
    c.lineWidth = 2.65
    c.strokeRect(margin, margin, 14*step, 14*step)
    for (const i of [48, 56, 112, 168, 176]) circle(c, x(i), y(i), 5.2, '#502408')
    return c.canvas
  }

  function piece(white) {
    const c = layer(66)
    const g = stops(c.createRadialGradient(25, 22, 0, 30, 29, 27), white ? [
      [0,'#fff'],[.34,'#fffefa'],[.58,'#fff9f0'],[.88,'#ead7cb'],[1,'#cba693']
    ] : [
      [0,'#b0a59e'],[.21,'#605553'],[.52,'#30292c'],[.89,'#18151b'],[1,'#51413b']
    ])
    c.shadowColor = '#67270099'
    c.shadowBlur = 7
    c.shadowOffsetX = 3
    c.shadowOffsetY = 8
    circle(c, 33, 33, 22, g)
    c.shadowColor = 'transparent'
    circle(c, 33, 33, 22, null, white ? '#96521955' : '#180c12b0', 1.2)
    circle(c, 25, 22, 2.7, '#fffef5da')
    return c.canvas
  }
  const base = maple(), pieces = [null, piece(false), piece(true)]
  let board = [], enabled = false, last = -1, changed = [], winning = []
  let hover = -1, focus = 112, keyboard = false
  const valid = i => enabled && i >= 0 && i < 225 && board[i] === 0
  function paint() {
    ctx.drawImage(base, 0, 0, size, size)
    for (let i = 0; i < 225; i++) {
      if (board[i]) ctx.drawImage(pieces[board[i]], x(i)-33, y(i)-33, 66, 66)
    }
    for (const i of changed) {
      circle(ctx, x(i), y(i), 23.3, null, '#fffae9da', 5)
      circle(ctx, x(i), y(i), 23.3, null, '#f05b04', 3)
    }
    if (winning.length) {
      ctx.save()
      ctx.lineCap = 'round'
      ctx.beginPath()
      winning.forEach((i, j) => j ? ctx.lineTo(x(i), y(i)) : ctx.moveTo(x(i), y(i)))
      ctx.lineWidth = 10; ctx.strokeStyle = '#fff0b6cc'; ctx.stroke()
      ctx.lineWidth = 5; ctx.strokeStyle = '#db3907'; ctx.stroke()
      ctx.restore()
    }
    if (last >= 0 && board[last]) circle(ctx, x(last), y(last), 5, '#eb3617', '#fff3d7', 1.8)
    const aim = keyboard ? focus : hover
    if (valid(aim)) {
      ctx.globalAlpha = .47
      ctx.drawImage(pieces[1], x(aim)-33, y(aim)-33, 66, 66)
      ctx.globalAlpha = 1
    }
    if (enabled && keyboard) circle(ctx, x(focus), y(focus), 23, null, '#156068', 4)
  }
  function location(e) {
    const rect = canvas.getBoundingClientRect()
    const col = Math.round(((e.clientX-rect.left)*size/rect.width-margin)/step)
    const row = Math.round(((e.clientY-rect.top)*size/rect.height-margin)/step)
    return col >= 0 && row >= 0 && col < 15 && row < 15 ? row*15 + col : -1
  }
  function point(e) {
    if (!enabled) return
    const i = location(e)
    if (keyboard || i !== hover) {
      keyboard = false
      hover = i
      paint()
    }
  }
  function leave() {
    if (hover !== -1) { hover = -1; paint() }
  }
  function play(i) {
    if (!valid(i)) return
    focus = i
    hover = -1
    onPlay(i)
  }
  canvas.addEventListener('pointermove', point)
  canvas.addEventListener('pointerdown', point)
  canvas.addEventListener('pointerleave', leave)
  canvas.addEventListener('pointercancel', leave)
  // Use only click for committing a move. Touch generates its own click too.
  canvas.addEventListener('click', e => play(e.detail ? location(e) : focus))
  canvas.addEventListener('blur', () => { keyboard = false; hover = -1; paint() })
  canvas.addEventListener('keydown', e => {
    if (!enabled || e.altKey || e.ctrlKey || e.metaKey) return
    const deltas = {ArrowLeft:-1, ArrowRight:1, ArrowUp:-15, ArrowDown:15}
    if (!deltas[e.key] && e.key !== 'Enter' && e.key !== ' ') return
    e.preventDefault()
    keyboard = true
    if (deltas[e.key]) {
      const delta = deltas[e.key]
      const next = focus + delta
      if (next >= 0 && next < 225 && (Math.abs(delta) === 15 || Math.abs(next%15 - focus%15) === 1)) focus = next
      paint()
    } else if (!e.repeat) play(focus)
  })

  return function draw(boardArray, lastIndex = -1, changedIndices = [], winningIndices = [], canPlay = true) {
    board = boardArray
    last = lastIndex
    changed = changedIndices
    winning = winningIndices
    enabled = canPlay
    if (!enabled) hover = -1
    canvas.style.cursor = enabled ? 'crosshair' : 'default'
    canvas.setAttribute('aria-disabled', String(!enabled))
    paint()
  }
};
