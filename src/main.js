import './styles.css'
import './glass.css'
import { initAppearance } from './lib/appearance.js'
import { bindGlassPointer, initScrollProgress, revealSections } from './lib/surface.js'
import { h } from './lib/dom.js'
import { supabase, isConfigured } from './lib/supabase.js'
import { currentPath, navigate, startRouter } from './lib/router.js'
import { createHabitStore } from './lib/store.js'
import { startReminderLoop } from './lib/reminders.js'
import { notificationPermission, notificationsSupported } from './lib/reminders.js'
import { toast } from './lib/toast.js'
import { friendlyAuthMessage } from './components/social-auth.js'
import { mountLanding } from './views/landing.js'
import { mountAuth } from './views/auth.js'
import { mountResetPassword } from './views/reset-password.js'
import { mountConfigNotice } from './views/config-notice.js'
import { mountDemo } from './views/demo.js'
import { createShell } from './views/shell.js'
import { mountToday } from './views/today.js'
import { mountHabits } from './views/habits.js'
import { mountInsights } from './views/insights.js'
import { mountSettings } from './views/settings.js'
import { mountMfaGate } from './views/mfa-gate.js'
import { assuranceLevels } from './lib/mfa.js'

// Before anything paints, so the saved theme and accent are already in place.
initAppearance()
initScrollProgress()
bindGlassPointer()

const root = document.getElementById('app')

const PAGES = {
  '/today': mountToday,
  '/habits': mountHabits,
  '/insights': mountInsights,
  '/settings': mountSettings,
}

let session = null
let ready = false
let recoveryIntent = new URLSearchParams(window.location.search).get('recovery') === '1'
let store = null
let shell = null
let pageHost = null
let pageTeardown = null
let stopReminders = null
let stopRouter = null
let renderedKey = ''
let stopBootView = null
let stopPageReveal = null
let aal2Required = false
let aal2Checked = false
let assurancePending = false

boot()

const DEMO_KEY = 'tally:demo'

/** Demo mode survives a reload or a direct link to any page. */
function demoRequested() {
  if (new URLSearchParams(window.location.search).get('demo') === '1') {
    try {
      window.sessionStorage.setItem(DEMO_KEY, '1')
    } catch {
      /* private mode; the query flag still works for this load */
    }
    return true
  }
  try {
    return window.sessionStorage.getItem(DEMO_KEY) === '1'
  } catch {
    return false
  }
}

async function boot() {
  if (!isConfigured) {
    const path = currentPath()

    // With no backend there are no real rows, so the app routes run on sample
    // data (clearly labelled) instead of showing an empty shell.
    if (PAGES[path] || path === '/demo') {
      renderDemo()
      return
    }

    if (path === '/login' || path === '/signup') {
      renderPublic((el) => mountAuth(el, { initialMode: path === '/signup' ? 'signup' : 'signin' }))
      return
    }

    if (path === '/') {
      renderPublic((el) => mountLanding(el))
      return
    }

    if (demoRequested()) {
      renderDemo()
      return
    }

    renderPublic((el) => mountConfigNotice(el))
    return
  }

  reportAuthError()
  store = createHabitStore()
  stopRouter = startRouter(handleRoute)

  supabase.auth.onAuthStateChange((event, nextSession) => {
    if (event === 'PASSWORD_RECOVERY') recoveryIntent = true
    if (!ready) return
    applySession(nextSession, event)
  })

  const { data, error } = await supabase.auth.getSession()
  ready = true
  if (error) {
    applySession(null, 'ERROR')
    return
  }
  applySession(data.session, 'INIT')
}

/* ------------------------------------------------------------------ routes */

function applySession(nextSession, event) {
  const previousId = session?.user?.id ?? null
  const nextId = nextSession?.user?.id ?? null
  session = nextSession

  if (nextSession && event === 'SIGNED_IN' && previousId && previousId !== nextId) {
    store?.reset()
  }

  // A different account (or none) must be re-checked for a second factor.
  if (previousId !== nextId) {
    aal2Checked = false
    aal2Required = false
    assurancePending = false
  }

  if (!session) {
    recoveryIntent = false
    stopReminders?.()
    stopReminders = null
    store?.reset()
    destroyShell()
    renderedKey = ''
  }

  handleRoute()
}

function handleRoute() {
  if (!ready && isConfigured) return

  /* An enrolled authenticator must be answered before anything queries the database. */
  if (session && !aal2Checked) {
    if (!assurancePending) {
      assurancePending = true
      checkAssurance()
    }
    return
  }

  if (session && aal2Required) {
    renderMfaChallenge()
    return
  }

  const path = currentPath()

  /* Recovery holds the screen until the new password is saved. */
  if (session && recoveryIntent) {
    renderRecovery()
    return
  }

  if (!session) {
    destroyShell()
    if (path === '/login' || path === '/signup' || path === '/') {
      renderKeyed(`public:${path}:${recoveryIntent}`, () => {
        if (path === '/') renderPublic((el) => mountLanding(el))
        else renderPublic((el) => mountAuth(el, { initialMode: path === '/signup' ? 'signup' : 'signin' }))
      })
      return
    }
    navigate('/login', { replace: true })
    return
  }

  if (!PAGES[path]) {
    navigate('/today', { replace: true })
    return
  }

  renderKeyed(`private:${path}:${session.user.id}`, () => {
    ensureShell(path)
    mountPage(path)
  })
}

function mountPage(path) {
  pageTeardown?.()
  pageHost?.remove()

  pageHost = h('div')
  pageTeardown =
    PAGES[path](pageHost, {
      store,
      session,
      onSignOut: signOut,
    }) || null
  shell.setContent(pageHost)
  shell.setActive(path)
  mountReveals(pageHost)

  store.load()
  startReminders()
}

/* ------------------------------------------------------------- presentation */

function ensureShell(path) {
  if (shell) return
  shell = createShell({ email: session.user.email || 'Signed in', activePath: path })
  root.replaceChildren(shell.el)
}

function destroyShell() {
  stopPageReveal?.()
  stopPageReveal = null
  pageTeardown?.()
  pageTeardown = null
  pageHost?.remove()
  pageHost = null
  shell?.destroy()
  shell = null
}

function renderPublic(mount) {
  destroyShell()
  const host = h('div')
  root.replaceChildren(host)
  stopBootView?.()
  stopBootView = mount(host) || null
  mountReveals(host)
}

/** Sections on a freshly mounted route arrive as the reader scrolls. */
function mountReveals(host) {
  stopPageReveal?.()
  stopPageReveal = revealSections(host)
}

function renderRecovery() {
  renderPublic((el) =>
    mountResetPassword(el, {
      onDone: () => {
        recoveryIntent = false
        cleanUrl()
        handleRoute()
      },
      onCancel: async () => {
        recoveryIntent = false
        cleanUrl()
        await supabase.auth.signOut()
      },
    }),
  )
  renderedKey = 'recovery'
}

/* ------------------------------------------------------------------- 2FA */

async function checkAssurance() {
  try {
    const { currentLevel, nextLevel } = await assuranceLevels()
    aal2Required = nextLevel === 'aal2' && currentLevel !== 'aal2'
  } catch {
    // A token we cannot read is treated as a normal session; the API will say otherwise.
    aal2Required = false
  }
  aal2Checked = true
  assurancePending = false
  handleRoute()
}

function renderMfaChallenge() {
  renderKeyed('mfa', () => {
    renderPublic((el) =>
      mountMfaGate(el, {
        onVerified: () => {
          aal2Required = false
          aal2Checked = true
          assurancePending = false
          renderedKey = ''
          handleRoute()
        },
        onSignOut: signOut,
      }),
    )
  })
}

function renderDemo() {
  const host = h('div')
  root.replaceChildren(host)
  mountDemo(host)
  mountReveals(host)
}

/** Avoid rebuilding a page for a token refresh or a duplicate event. */
function renderKeyed(key, build) {
  if (renderedKey === key) return
  renderedKey = key
  build()
}

function cleanUrl() {
  if (!window.location.search && !window.location.hash) return
  window.history.replaceState({}, '', window.location.pathname)
}

function reportAuthError() {
  const params = new URLSearchParams(window.location.search)
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''))
  const message =
    params.get('error_description') ||
    hash.get('error_description') ||
    params.get('error') ||
    hash.get('error')

  if (!message) return
  toast(friendlyAuthMessage(decodeURIComponent(message.replace(/\+/g, ' '))), { tone: 'error' })
  window.history.replaceState({}, '', window.location.pathname)
}

/* ---------------------------------------------------------------- reminders */

function startReminders() {
  if (stopReminders || !store) return
  stopReminders = startReminderLoop({
    store,
    onDue: (habit) => {
      toast(`${habit.name} is still waiting to be stamped today.`, { tone: 'info' })
      if (notificationsSupported() && notificationPermission() === 'granted') {
        try {
          new Notification('Tally', {
            body: `${habit.name} is still waiting to be stamped today.`,
            tag: habit.id,
          })
        } catch {
          /* Safari on iOS needs a service worker; the in-app toast still shows. */
        }
      }
    },
  })
}

async function signOut() {
  const { error } = await supabase.auth.signOut()
  if (error) {
    toast(error.message, { tone: 'error' })
    return
  }
  renderedKey = ''
  aal2Checked = false
  aal2Required = false
  assurancePending = false
}

/* Keep a referencable teardown for the router on full teardown. */
window.addEventListener('pagehide', () => {
  stopReminders?.()
  stopRouter?.()
})
