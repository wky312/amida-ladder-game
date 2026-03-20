import { useState, useRef, useEffect } from 'react'
import './App.css'

// ── Data ──────────────────────────────────────────────────────────────────────

const ALL_PLAYERS = [
  '翁健評', '馬國怡', '翁安禹', '翁安亭', '翁慧珊', '林國華', '林美杏', '翁健翔',
  '卓意屏', '翁嘉曼', '翁奕涵', '高敬堯', '高淮辰', '翁奕凱', '陳雅姵', '翁樂晨',
  '翁樂庭', '翁梓育', '吳珮姍', '翁姮淇', '翁恒捷', '翁于晴', '翁晨祐', '翁旌賀',
  '康瓈今', '翁宥騏', '翁子淵', '翁旌堡', '林妍伶', '翁崇軒', '翁崇恆', '翁聖雅',
  '高立威', '高苡恩', '高苡晨', '翁崑陽', '殷翊慈', '翁煦甯',
]

const PRIZE_POOL = [
  '🍽️ 洗碗', '🍺 喝一杯', '🎤 唱一首', '💃 跳支舞', '🤣 說個笑話',
  '🤝 請客一次', '😎 免罰！', '🍗 多吃一塊', '😴 跳過', '🎁 抽禮物',
]

const PALETTE = [
  '#e74c3c', '#3498db', '#2ecc71', '#f39c12', '#9b59b6',
  '#1abc9c', '#e67e22', '#e91e63', '#00bcd4', '#8bc34a',
  '#ff5722', '#607d8b', '#795548', '#ff9800', '#673ab7',
  '#009688', '#c0392b', '#2980b9', '#27ae60', '#d35400',
  '#8e44ad', '#16a085', '#d68910', '#cb4335', '#117a65',
  '#1a5276', '#6c3483', '#1e8449', '#784212', '#4d5656',
  '#943126', '#2e4057', '#884ea0', '#1f618d', '#117864',
  '#1d8348', '#a04000', '#6e2f8b',
]

// ── Canvas layout constants ───────────────────────────────────────────────────

const PAD_LEFT  = 10
const PAD_RIGHT = 10
const PAD_TOP   = 100   // space for rotated names
const PAD_BOT   = 90    // space for rotated prize labels
const ROW_H     = 42
const ROWS      = 14

function getColW(n) {
  if (n <= 6)  return 90
  if (n <= 12) return 76
  if (n <= 20) return 62
  if (n <= 30) return 52
  return 46
}

// ── Pure helpers ──────────────────────────────────────────────────────────────

function shuffle(arr) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// `count` slots get the punishment, the rest are 免罰
function makePrizes(n, punishment, count) {
  const slots = Array.from({ length: n }, (_, i) => (i < count ? punishment : '😎 免罰！'))
  return shuffle(slots)
}

function makeBars(n) {
  const bars = []
  for (let row = 0; row < ROWS; row++) {
    // Randomise evaluation order to avoid left-bias
    const cols = shuffle(Array.from({ length: n - 1 }, (_, i) => i))
    const used = new Set()
    for (const col of cols) {
      if (!used.has(col) && !used.has(col + 1) && Math.random() < 0.45) {
        bars.push({ row, col })
        used.add(col)
        used.add(col + 1)
      }
    }
  }
  return bars
}

// Returns: for player at start column i, which bottom column do they reach?
function computeDestinations(n, bars) {
  return Array.from({ length: n }, (_, start) => {
    let col = start
    for (let row = 0; row < ROWS; row++) {
      if (bars.some(b => b.row === row && b.col === col))       col++
      else if (bars.some(b => b.row === row && b.col === col - 1)) col--
    }
    return col
  })
}

// ── Canvas drawing ────────────────────────────────────────────────────────────

function drawLadder(canvas, { players, prizes, bars, showPaths }) {
  const n   = players.length
  const CW  = getColW(n)
  const W   = PAD_LEFT + PAD_RIGHT + (n - 1) * CW
  const H   = PAD_TOP + PAD_BOT + ROWS * ROW_H

  canvas.width  = W
  canvas.height = H

  const ctx     = canvas.getContext('2d')
  const isDark  = window.matchMedia('(prefers-color-scheme: dark)').matches
  const fg      = isDark ? '#d0d0e8' : '#1a1a2e'
  const bg      = isDark ? '#1a1a2e' : '#ffffff'
  const lineCol = isDark ? '#8a8aaa' : '#444'

  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)

  const cx   = c => PAD_LEFT + c * CW
  const topY = PAD_TOP
  const botY = PAD_TOP + ROWS * ROW_H
  const barY = row => topY + (row + 0.5) * ROW_H

  // ── Vertical lines
  ctx.lineWidth   = 2
  ctx.strokeStyle = lineCol
  for (let i = 0; i < n; i++) {
    ctx.beginPath()
    ctx.moveTo(cx(i), topY)
    ctx.lineTo(cx(i), botY)
    ctx.stroke()
  }

  // ── Horizontal bars
  for (const { row, col } of bars) {
    const y = barY(row)
    ctx.beginPath()
    ctx.moveTo(cx(col),     y)
    ctx.lineTo(cx(col + 1), y)
    ctx.stroke()
  }

  // ── Coloured paths (reveal mode)
  if (showPaths) {
    for (let start = 0; start < n; start++) {
      const color = PALETTE[start % PALETTE.length]
      ctx.strokeStyle  = color
      ctx.lineWidth    = 3
      ctx.globalAlpha  = 0.82

      let col = start
      ctx.beginPath()
      ctx.moveTo(cx(col), topY)

      for (let row = 0; row < ROWS; row++) {
        const midY  = barY(row)
        const nextY = topY + (row + 1) * ROW_H

        ctx.lineTo(cx(col), midY)
        if (bars.some(b => b.row === row && b.col === col)) {
          col++
          ctx.lineTo(cx(col), midY)
        } else if (bars.some(b => b.row === row && b.col === col - 1)) {
          col--
          ctx.lineTo(cx(col), midY)
        }
        ctx.lineTo(cx(col), nextY)
      }

      ctx.stroke()
    }
    ctx.globalAlpha = 1
  }

  // ── Player names (top, rotated ~65°)
  ctx.font = 'bold 13px sans-serif'
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = showPaths ? PALETTE[i % PALETTE.length] : fg
    ctx.save()
    ctx.translate(cx(i), topY - 8)
    ctx.rotate(-1.15)        // ~66 degrees counter-clockwise
    ctx.textAlign = 'right'
    ctx.textBaseline = 'middle'
    ctx.fillText(players[i], 0, 0)
    ctx.restore()
  }

  // ── Prize labels (bottom, rotated ~65°)
  ctx.font = '12px sans-serif'
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = fg
    ctx.save()
    ctx.translate(cx(i), botY + 8)
    ctx.rotate(1.15)         // ~66 degrees clockwise
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText(prizes[i], 0, 0)
    ctx.restore()
  }
}

// ── Screen: Select ────────────────────────────────────────────────────────────

function SelectScreen({ selected, onToggle, onSelectAll, onClear, onStart }) {
  const [punishment, setPunishment] = useState(PRIZE_POOL[0])
  const [custom,     setCustom]     = useState('')
  const [useCustom,  setUseCustom]  = useState(false)
  const [count,      setCount]      = useState(1)

  const n           = selected.size
  const maxCount    = Math.max(1, n - 1)
  const effectiveP  = useCustom ? (custom.trim() || '（未填）') : punishment
  const safeCount   = Math.min(count, maxCount)

  const handleStart = () => onStart(effectiveP, safeCount)

  return (
    <div className="screen select-screen">
      <h1 className="title">🎋 阿彌陀籤</h1>

      {/* ── Punishment picker ── */}
      <section className="setup-card">
        <h2 className="setup-label">懲罰項目</h2>
        <div className="prize-grid">
          {PRIZE_POOL.map(p => (
            <button
              key={p}
              className={`prize-btn${!useCustom && punishment === p ? ' active' : ''}`}
              onClick={() => { setPunishment(p); setUseCustom(false) }}
            >
              {p}
            </button>
          ))}
        </div>
        <div className="custom-row">
          <label className={`prize-btn custom-btn${useCustom ? ' active' : ''}`}>
            <input
              type="checkbox"
              checked={useCustom}
              onChange={e => setUseCustom(e.target.checked)}
            />
            自訂：
          </label>
          <input
            className="custom-input"
            type="text"
            placeholder="輸入懲罰內容…"
            value={custom}
            onFocus={() => setUseCustom(true)}
            onChange={e => { setCustom(e.target.value); setUseCustom(true) }}
          />
        </div>

        {/* ── Loser count ── */}
        <div className="count-row">
          <span className="setup-label">受罰人數</span>
          <div className="count-ctrl">
            <button
              className="btn btn-secondary count-btn"
              disabled={count <= 1}
              onClick={() => setCount(c => Math.max(1, c - 1))}
            >－</button>
            <span className="count-num">{safeCount}</span>
            <button
              className="btn btn-secondary count-btn"
              disabled={safeCount >= maxCount}
              onClick={() => setCount(c => c + 1)}
            >＋</button>
          </div>
          {n >= 2 && (
            <span className="count-hint">
              {safeCount} 人「{effectiveP}」，其餘 {n - safeCount} 人免罰
            </span>
          )}
        </div>
      </section>

      {/* ── Player list ── */}
      <div className="toolbar">
        <button className="btn btn-secondary" onClick={onSelectAll}>全選</button>
        <button className="btn btn-secondary" onClick={onClear}>清除</button>
        <span className="count">已選 {n} 人</span>
      </div>

      <div className="player-grid">
        {ALL_PLAYERS.map(name => (
          <label
            key={name}
            className={`player-tag${selected.has(name) ? ' selected' : ''}`}
          >
            <input
              type="checkbox"
              checked={selected.has(name)}
              onChange={() => onToggle(name)}
            />
            {name}
          </label>
        ))}
      </div>

      <button
        className="btn btn-primary btn-large"
        disabled={n < 2}
        onClick={handleStart}
      >
        開始抽籤 🚀
      </button>
    </div>
  )
}

// ── Screen: Ladder ────────────────────────────────────────────────────────────

function LadderScreen({ players, prizes, bars, onReshuffle, onReveal, onBack, canvasRef }) {
  useEffect(() => {
    if (canvasRef.current) {
      drawLadder(canvasRef.current, { players, prizes, bars, showPaths: false })
    }
  }, [players, prizes, bars, canvasRef])

  return (
    <div className="screen ladder-screen">
      <div className="header">
        <button className="btn btn-ghost" onClick={onBack}>← 返回</button>
        <h2 className="header-title">阿彌陀籤</h2>
        <div className="header-actions">
          <button className="btn btn-secondary" onClick={onReshuffle}>🔀 重新洗牌</button>
          <button className="btn btn-primary"   onClick={onReveal}>揭曉結果 🎉</button>
        </div>
      </div>
      <div className="canvas-scroll">
        <canvas ref={canvasRef} />
      </div>
    </div>
  )
}

// ── Screen: Reveal ────────────────────────────────────────────────────────────

function RevealScreen({ players, prizes, punishment, bars, onBack, onRestart, canvasRef }) {
  const dests   = computeDestinations(players.length, bars)
  const results = players.map((player, i) => ({
    player,
    prize: prizes[dests[i]],
    color: PALETTE[i % PALETTE.length],
    isLoser: prizes[dests[i]] !== '😎 免罰！',
  }))
  const losers  = results.filter(r => r.isLoser)

  useEffect(() => {
    if (canvasRef.current) {
      drawLadder(canvasRef.current, { players, prizes, bars, showPaths: true })
    }
  }, [players, prizes, bars, canvasRef])

  return (
    <div className="screen reveal-screen">
      <div className="header">
        <button className="btn btn-ghost" onClick={onBack}>← 重新選人</button>
        <h2 className="header-title">🎉 揭曉結果</h2>
        <button className="btn btn-secondary" onClick={onRestart}>再玩一次 🔄</button>
      </div>

      {/* ── Loser banner ── */}
      {losers.length > 0 && (
        <div className="loser-banner">
          {losers.map(({ player, prize, color }) => (
            <div key={player} className="loser-card">
              <span className="loser-emoji">😱</span>
              <span className="loser-name" style={{ color }}>{player}</span>
              <span className="loser-prize">{prize}</span>
            </div>
          ))}
        </div>
      )}

      <div className="reveal-body">
        <div className="canvas-scroll">
          <canvas ref={canvasRef} />
        </div>

        <aside className="results-panel">
          <h3>結果清單</h3>
          {results.map(({ player, prize, color, isLoser }) => (
            <div
              key={player}
              className={`result-item${isLoser ? ' result-loser' : ''}`}
              style={{ borderLeftColor: color }}
            >
              <span className="result-player" style={{ color }}>{player}</span>
              <span className="result-prize">{prize}</span>
            </div>
          ))}
        </aside>
      </div>
    </div>
  )
}

// ── App root ──────────────────────────────────────────────────────────────────

export default function App() {
  const [screen,     setScreen]     = useState('select')
  const [selected,   setSelected]   = useState(new Set())
  const [players,    setPlayers]    = useState([])
  const [prizes,     setPrizes]     = useState([])
  const [punishment, setPunishment] = useState('')
  const [bars,       setBars]       = useState([])

  const ladderRef = useRef(null)
  const revealRef = useRef(null)

  const togglePlayer = name =>
    setSelected(prev => {
      const next = new Set(prev)
      next.has(name) ? next.delete(name) : next.add(name)
      return next
    })

  const handleStart = (pun, count) => {
    const p  = ALL_PLAYERS.filter(n => selected.has(n))
    const pr = makePrizes(p.length, pun, count)
    const b  = makeBars(p.length)
    setPlayers(p)
    setPrizes(pr)
    setPunishment(pun)
    setBars(b)
    setScreen('ladder')
  }

  const handleReshuffle = () => setBars(makeBars(players.length))

  const handleRestart = () => {
    setSelected(new Set())
    setScreen('select')
  }

  if (screen === 'select')
    return (
      <SelectScreen
        selected={selected}
        onToggle={togglePlayer}
        onSelectAll={() => setSelected(new Set(ALL_PLAYERS))}
        onClear={() => setSelected(new Set())}
        onStart={handleStart}
      />
    )

  if (screen === 'ladder')
    return (
      <LadderScreen
        players={players}
        prizes={prizes}
        bars={bars}
        onReshuffle={handleReshuffle}
        onReveal={() => setScreen('reveal')}
        onBack={() => setScreen('select')}
        canvasRef={ladderRef}
      />
    )

  return (
    <RevealScreen
      players={players}
      prizes={prizes}
      punishment={punishment}
      bars={bars}
      onBack={() => setScreen('select')}
      onRestart={handleRestart}
      canvasRef={revealRef}
    />
  )
}
