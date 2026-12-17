/** The branches of ErrorPage, rendered to HTML (effects don't run here; the e2e tests cover those). */
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { createStaticHandler, createStaticRouter, StaticRouterProvider } from 'react-router-dom'
import { expect, it } from 'vitest'
import { PageLoadError } from '@/lib/pageRecovery'
import ErrorPage from '@/pages/ErrorPage'

async function render(path: string, error?: unknown, inShell = false): Promise<string> {
  const routes = [
    {
      path: '/',
      errorElement: createElement(ErrorPage, { inShell }),
      children: [{ path: 'broken', loader: () => { throw error }, element: null }],
    },
  ]
  const handler = createStaticHandler(routes)
  const context = await handler.query(new Request(`http://localhost${path}`))
  if (context instanceof Response) throw new Error('unexpected redirect')
  return renderToString(createElement(StaticRouterProvider, { router: createStaticRouter(handler.dataRoutes, context), context, hydrate: false }))
}

it('an unknown address shows "Page not found"', async () => {
  const html = await render('/nope')
  expect(html).toContain('Page not found')
  expect(html).not.toContain('Something went wrong')
})

it('any other error shows the calm error screen', async () => {
  const html = await render('/broken', new Error('boom'))
  expect(html).toContain('Something went wrong')
  expect(html).toMatch(/role="alert"[^>]*>Your data is safe\. Reload the page to try again\./)
  expect(html).toContain('>Reload</button>')
  expect(html).toContain('href="/"')
  expect(html).not.toContain('Page not found')
  expect(html).toContain('<main')
})

it('inside the app shell it doesn’t add a second <main>', async () => {
  expect(await render('/broken', new Error('boom'), true)).not.toContain('<main')
})

it('a page that couldn’t load stays blank while recovering', async () => {
  const html = await render('/broken', new PageLoadError(new TypeError('Importing a module script failed.'), false))
  expect(html).toContain('Loading page…')
  expect(html).not.toContain('Something went wrong')
})
