/**
 * Demo preview: the real pages backed by in-memory data, for looking at the
 * app before a Supabase project exists. Nothing here is saved anywhere.
 */
import { h } from '../lib/dom.js'
import * as demoApi from '../lib/demo-api.js'
import { createHabitStore } from '../lib/store.js'
import { currentPath, startRouter } from '../lib/router.js'
import { createShell } from './shell.js'
import { mountToday } from './today.js'
import { mountHabits } from './habits.js'
import { mountInsights } from './insights.js'
import { mountSettings } from './settings.js'

const PAGES = {
  '/today': mountToday,
  '/habits': mountHabits,
  '/insights': mountInsights,
  '/settings': mountSettings,
}

const demoSession = { user: { id: 'demo', email: 'demo@tally.local' } }

export function mountDemo(root) {
  const store = createHabitStore(demoApi)
  const ribbon = h(
    'div',
    { class: 'demo-ribbon', role: 'status' },
    h('strong', {}, 'Demo data'),
    h('span', {}, 'Every change lives in this tab only and vanishes on reload.'),
    h(
      'button',
      {
        type: 'button',
        class: 'link-btn',
        onclick: () => {
          try {
            window.sessionStorage.removeItem('tally:demo')
          } catch {
            /* nothing to clear */
          }
          window.location.assign('/')
        },
      },
      'Connect Supabase instead',
    ),
  )

  const host = h('div')
  root.replaceChildren(ribbon, host)

  let shell = null
  let pageTeardown = null

  function render() {
    const path = PAGES[currentPath()] ? currentPath() : '/today'

    if (!shell) {
      shell = createShell({ email: demoSession.user.email, activePath: path })
      host.replaceChildren(shell.el)
    }

    pageTeardown?.()
    const pageHost = h('div')
    pageTeardown =
      PAGES[path](pageHost, {
        store,
        session: demoSession,
        onSignOut: () => window.location.assign('/'),
      }) || null
    shell.setContent(pageHost)
    shell.setActive(path)
  }

  store.load()
  const stopRouter = startRouter(render)
  render()

  return () => {
    stopRouter()
    pageTeardown?.()
    shell?.destroy()
    ribbon.remove()
  }
}
