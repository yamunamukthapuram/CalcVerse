import React, { useEffect, useState, useRef } from 'react'
import { create, all } from 'mathjs'
import katex from 'katex'
import html2canvas from 'html2canvas'
import jsPDF from 'jspdf'

const math = create(all)

const defaultExpr = '2*x + 3'

export default function Workspace() {
  const [tool, setTool] = useState('evaluate')
  const [expr, setExpr] = useState(defaultExpr)
  const [result, setResult] = useState('')
  const [latex, setLatex] = useState('')
  const [error, setError] = useState('')
  const [range, setRange] = useState({ a: '-5', b: '5' })
  const [history, setHistory] = useState([])
  const [favorites, setFavorites] = useState([])
  const [plotData, setPlotData] = useState(null)
  const workspaceRef = useRef()

  useEffect(() => {
    // tool switching from sidebar buttons
    const buttons = document.querySelectorAll('.nav-btn')
    function clickHandler(e) {
      const t = e.currentTarget.getAttribute('data-tool')
      setTool(t)
      setError('')
      setPlotData(null)
    }
    buttons.forEach(b => b.addEventListener('click', clickHandler))
    return () => buttons.forEach(b => b.removeEventListener('click', clickHandler))
  }, [])

  useEffect(() => {
    const h = localStorage.getItem('calcverse.history')
    const f = localStorage.getItem('calcverse.favorites')
    if (h) setHistory(JSON.parse(h))
    if (f) setFavorites(JSON.parse(f))
  }, [])

  useEffect(() => {
    localStorage.setItem('calcverse.history', JSON.stringify(history))
  }, [history])
  useEffect(() => {
    localStorage.setItem('calcverse.favorites', JSON.stringify(favorites))
  }, [favorites])

  function addHistory(entry) {
    setHistory(prev => [entry].concat(prev).slice(0, 100))
  }

  const evalExpression = () => {
    setError('')
    setResult('')
    setLatex('')
    try {
      const node = math.parse(expr)
      const val = node.evaluate()
      setResult(String(val))
      const tex = node.toTex({ parenthesis: 'keep' })
      setLatex(tex + ' = ' + math.parse(String(val)).toTex())
      const entry = { type: 'eval', expr, result: String(val), time: Date.now() }
      addHistory(entry)
    } catch (e) {
      setError(e.message || String(e))
    }
  }

  const derivative = () => {
    setError(''); setResult(''); setLatex('')
    try {
      const node = math.parse(expr)
      const d = math.derivative(node, 'x')
      setResult(d.toString())
      setLatex('\\frac{d}{dx}(' + node.toTex() + ') = ' + d.toTex())
      addHistory({ type: 'derivative', expr, result: d.toString(), time: Date.now() })
    } catch (e) {
      setError(e.message || String(e))
    }
  }

  // numeric Simpson integrator
  const integrateNumeric = (fn, a, b, n=1000) => {
    const h = (b - a) / n
    let s = 0
    for (let i=0;i<=n;i++){
      const x = a + i*h
      const fx = fn(x)
      if (i===0 || i===n) s += fx
      else if (i%2===0) s += 2*fx
      else s += 4*fx
    }
    return (h/3)*s
  }

  const integral = () => {
    setError(''); setResult(''); setLatex('')
    try {
      const node = math.parse(expr)
      const a = parseFloat(range.a)
      const b = parseFloat(range.b)
      if (isNaN(a) || isNaN(b)) throw new Error('Invalid range')
      const f = x => node.evaluate({ x })
      const val = integrateNumeric(f, a, b, 2000)
      setResult(String(val))
      setLatex('\\int_{' + a + '}^{' + b + '} ' + node.toTex() + ' \, dx \approx ' + math.format(val, { precision: 14 }))
      addHistory({ type: 'integral', expr, range: {a,b}, result: String(val), time: Date.now() })
    } catch (e) {
      setError(e.message || String(e))
    }
  }

  const solveEq = () => {
    setError(''); setResult(''); setLatex('')
    try {
      // Expect format like '2*x+3=7' or 'sin(x)=0'
      if (!expr.includes('=')) throw new Error('Please include = in the equation')
      const [L,R] = expr.split('=')
      // solve numerically for x using simple scanning + Newton fallback
      const fnode = math.parse('(' + L + ')-(' + R + ')')
      const f = x => fnode.evaluate({ x })
      // scan for sign change
      let root = null
      const samples = 1000
      const a = -100, b = 100
      let prev = f(a)
      const step = (b-a)/samples
      for (let i=1;i<=samples;i++){
        const x = a + i*step
        const cur = f(x)
        if (isFinite(prev) && isFinite(cur) && prev===0) { root = a + (i-1)*step; break }
        if (isFinite(prev) && isFinite(cur) && prev*cur<0) {
          // bisection
          let lo = a + (i-1)*step, hi = x, m, fm
          for (let it=0; it<60; it++){
            m = (lo+hi)/2
            fm = f(m)
            if (!isFinite(fm)) break
            if (Math.abs(fm) < 1e-10) break
            if (f(lo)*fm <= 0) hi = m
            else lo = m
          }
          root = m
          break
        }
        prev = cur
      }
      if (root === null) throw new Error('No root found in range -100..100')
      setResult(String(root))
      setLatex('x \approx ' + math.format(root, { precision: 12 }))
      addHistory({ type: 'solve', expr, result: String(root), time: Date.now() })
    } catch (e) {
      setError(e.message || String(e))
    }
  }

  const plotFn = () => {
    setError(''); setResult(''); setLatex('')
    try {
      const node = math.parse(expr)
      const a = parseFloat(range.a)
      const b = parseFloat(range.b)
      if (isNaN(a) || isNaN(b)) throw new Error('Invalid range')
      const samples = 300
      const xs = Array.from({length: samples+1}, (_, i) => a + (b-a)*i/samples)
      const ys = xs.map(x => {
        try { return node.evaluate({ x }) } catch { return NaN }
      })
      setPlotData({ xs, ys })
      setResult('Plotted from ' + a + ' to ' + b)
      setLatex(node.toTex())
      addHistory({ type: 'plot', expr, range: {a,b}, time: Date.now() })
    } catch (e) {
      setError(e.message || String(e))
    }
  }

  const downloadPDF = async () => {
    if (!workspaceRef.current) return
    const el = workspaceRef.current
    const canvas = await html2canvas(el, { scale: 2 })
    const imgData = canvas.toDataURL('image/png')
    const pdf = new jsPDF({ unit: 'px', format: [canvas.width, canvas.height] })
    pdf.addImage(imgData, 'PNG', 0, 0, canvas.width, canvas.height)
    const name = 'calcverse-result-' + Date.now() + '.pdf'
    pdf.save(name)
  }

  const addFavorite = () => {
    setFavorites(prev => {
      const next = [{ expr, time: Date.now() }].concat(prev.filter(p => p.expr !== expr)).slice(0,50)
      return next
    })
  }

  return (
    <div className="workspace" ref={workspaceRef}>
      <div className="tools-row">
        <div className="tool-tabs">
          <button className={tool==='evaluate'?'active':''} onClick={()=>setTool('evaluate')}>Evaluate</button>
          <button className={tool==='plot'?'active':''} onClick={()=>setTool('plot')}>Plot</button>
          <button className={tool==='derivative'?'active':''} onClick={()=>setTool('derivative')}>Derivative</button>
          <button className={tool==='integral'?'active':''} onClick={()=>setTool('integral')}>Integral</button>
          <button className={tool==='solve'?'active':''} onClick={()=>setTool('solve')}>Solve</button>
          <button className={tool==='history'?'active':''} onClick={()=>setTool('history')}>History</button>
          <button className={tool==='favorites'?'active':''} onClick={()=>setTool('favorites')}>Favorites</button>
        </div>
        <div className="actions">
          <button className="btn" onClick={downloadPDF}>Export PDF</button>
          <button className="btn ghost" onClick={addFavorite}>★ Favorite</button>
        </div>
      </div>

      <div className="card primary">
        {(tool !== 'history' && tool !== 'favorites') && (
        <>
          <label className="label">Expression</label>
          <input className="input" value={expr} onChange={e=>setExpr(e.target.value)} />

          <div className="row">
            <div className="range-inputs" style={{display: tool==='plot' || tool==='integral' ? 'flex' : 'none'}}>
              <input className="small" value={range.a} onChange={e=>setRange(r=>({...r,a:e.target.value}))} />
              <span className="arrow">→</span>
              <input className="small" value={range.b} onChange={e=>setRange(r=>({...r,b:e.target.value}))} />
            </div>

            <div className="btns">
              {tool==='evaluate' && <button className="btn" onClick={evalExpression}>Evaluate</button>}
              {tool==='derivative' && <button className="btn" onClick={derivative}>Derivative</button>}
              {tool==='integral' && <button className="btn" onClick={integral}>Integral</button>}
              {tool==='solve' && <button className="btn" onClick={solveEq}>Solve</button>}
              {tool==='plot' && <button className="btn" onClick={plotFn}>Plot</button>}
            </div>
          </div>
        </>
        )}

        {error && <div className="error">{error}</div>}

        <div className="result-area">
          <div className="result-header">Result</div>
          <div className="result-body">
            <div className="result-value">{result}</div>
            <div className="latex-area" dangerouslySetInnerHTML={{__html: latex ? katex.renderToString(latex, { throwOnError: false, displayMode: true }) : ''}} />
          </div>
        </div>

        {plotData && (
          <div className="plot-wrap">
            <canvas id="plotCanvas" width="800" height="320"></canvas>
            <PlotCanvas data={plotData} />
          </div>
        )}

        {tool==='history' && (
          <div className="history-list">
            {history.length===0 && <div className="muted">No history yet.</div>}
            {history.map((h, i) => (
              <div key={i} className="history-item">
                <div className="h-expr">{h.expr}</div>
                <div className="h-meta">{new Date(h.time).toLocaleString()} · {h.type}</div>
                <div className="h-result">{h.result || ''}</div>
              </div>
            ))}
          </div>
        )}

        {tool==='favorites' && (
          <div className="history-list">
            {favorites.length===0 && <div className="muted">No favorites yet.</div>}
            {favorites.map((h, i) => (
              <div key={i} className="history-item">
                <div className="h-expr">{h.expr}</div>
                <div className="h-meta">{new Date(h.time).toLocaleString()}</div>
                <div>
                  <button className="btn small" onClick={()=>{ setExpr(h.expr); setTool('evaluate') }}>Use</button>
                </div>
              </div>
            ))}
          </div>
        )}

      </div>
    </div>
  )
}

function PlotCanvas({ data }) {
  React.useEffect(() => {
    const c = document.getElementById('plotCanvas')
    if (!c) return
    const ctx = c.getContext('2d')
    ctx.clearRect(0,0,c.width,c.height)
    const { xs, ys } = data
    const validYs = ys.filter(v => Number.isFinite(v))
    if (validYs.length===0) return
    const minY = Math.min(...validYs)
    const maxY = Math.max(...validYs)
    const minX = xs[0], maxX = xs[xs.length-1]
    const pad = 28
    const W = c.width - pad*2, H = c.height - pad*2
    ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--accent-2') || '#d9cfc3'
    ctx.lineWidth = 1
    // axes
    ctx.beginPath()
    ctx.moveTo(pad, pad)
    ctx.lineTo(pad, pad+H)
    ctx.lineTo(pad+W, pad+H)
    ctx.stroke()
    // plot
    ctx.beginPath()
    ys.forEach((y, i) => {
      if (!Number.isFinite(y)) return
      const x = pad + ((xs[i]-minX)/(maxX-minX))*W
      const yy = pad + H - ((y-minY)/(maxY-minY))*H
      if (i===0) ctx.moveTo(x, yy)
      else ctx.lineTo(x, yy)
    })
    ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--accent') || '#8b7d6b'
    ctx.lineWidth = 2
    ctx.stroke()
  }, [data])
  return null
}
