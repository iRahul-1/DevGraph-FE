import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

/** A fresh client per test, with retries off so failures assert immediately. */
export const makeQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
      mutations: { retry: false },
    },
  })

/**
 * Renders a tree with the router and query providers the app expects.
 * @param {React.ReactNode} ui
 * @param {{ route?: string, queryClient?: import('@tanstack/react-query').QueryClient }} [options]
 */
export function renderWithProviders(ui, { route = '/', queryClient = makeQueryClient() } = {}) {
  const result = render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
    </QueryClientProvider>,
  )
  return { ...result, queryClient }
}

/**
 * Builds a fetch stub from a map of 'METHOD /path' to a response spec.
 * @param {Record<string, { status?: number, body?: unknown }>} routes
 */
export function stubFetch(routes) {
  return async (input, init = {}) => {
    // The client emits relative /api/... paths when VITE_API_BASE_URL is empty (the dev-proxy
    // setup) and absolute ones otherwise, so a base is supplied for the relative case.
    const raw = typeof input === 'string' ? input : input.url
    const url = new URL(raw, 'http://test.local')
    const key = (init.method || 'GET') + ' ' + url.pathname
    const match = routes[key]
    if (!match) {
      return new Response(JSON.stringify({ error: 'NOT_FOUND', message: 'No stub for ' + key }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      })
    }
    const status = match.status ?? 200
    if (status === 204) return new Response(null, { status: 204 })
    return new Response(JSON.stringify(match.body ?? {}), {
      status,
      headers: { 'Content-Type': 'application/json' },
    })
  }
}
