import React from 'react'

export default function Header({ theme, setTheme }) {
  return (
    <header className="header">
      <div className="header-left">
        <h2 className="app-title">CalcVerse</h2>
      </div>
      <div className="header-right">
        <button className="icon-btn" onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}>
          {theme === 'light' ? 'Dark' : 'Light'}
        </button>
      </div>
    </header>
  )
}
