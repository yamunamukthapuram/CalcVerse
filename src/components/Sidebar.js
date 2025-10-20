import React from 'react'

const items = [
  { id: 'evaluate', label: 'Evaluate' },
  { id: 'plot', label: 'Plot' },
  { id: 'derivative', label: 'Derivative' },
  { id: 'integral', label: 'Integral' },
  { id: 'solve', label: 'Solve' },
  { id: 'history', label: 'History' },
  { id: 'favorites', label: 'Favorites' }
]

export default function Sidebar() {
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="logo">CV</div>
        <div className="brand-info">
          <div className="brand-name">CalcVerse</div>
          <div className="brand-sub">Math Solver </div>
        </div>
      </div>

      <nav className="nav">
        {items.map(it => (
          <button key={it.id} data-tool={it.id} className="nav-btn">{it.label}</button>
        ))}
      </nav>

      <div className="sidebar-foot">
        
      </div>
    </aside>
  )
}
