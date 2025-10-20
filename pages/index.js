import Head from 'next/head'
import { useEffect, useState } from 'react'
import { create, all } from 'mathjs'
import dynamic from 'next/dynamic'
import { motion } from 'framer-motion'
import Sidebar from '../src/components/Sidebar'
import Header from '../src/components/Header'
import Workspace from '../src/components/Workspace'

const math = create(all)

export default function Home() {
  const [theme, setTheme] = useState('light')
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  return (
    <>
      <Head>
        <title>CalcVerse —  Math Solver</title>
        <meta name="description" content="CalcVerse: evaluate, plot, solve equations, derivatives, integrals — professional math web app." />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;600;700&display=swap" rel="stylesheet" />
      </Head>

      <div className="app-shell">
        <Sidebar />
        <div className="main-area">
          <Header theme={theme} setTheme={setTheme} />
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="content">
            <Workspace />
          </motion.div>
        </div>
      </div>
    </>
  )
}
