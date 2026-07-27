import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { AppShell } from '../components/layout/AppShell'

vi.mock('../lib/api', () => ({
  dataApi: {
    refresh: vi.fn().mockResolvedValue({ status: 'demo', warning: 'No network request was made.' }),
  },
}))

describe('application shell', () => {
  it('provides keyboard navigation, command palette, and persistent disclaimer', async () => {
    const user = userEvent.setup()
    const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/overview']}>
          <Routes>
            <Route element={<AppShell />}>
              <Route path="/overview" element={<h1>Test overview</h1>} />
              <Route path="/events" element={<h1>Test events</h1>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    )
    expect(screen.getByText(/For research and educational purposes only/i)).toBeInTheDocument()
    await user.keyboard('{Control>}k{/Control}')
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Command search'), 'Event Lab')
    await user.click(screen.getByRole('button', { name: /Event Lab/i }))
    expect(await screen.findByRole('heading', { name: 'Test events' })).toBeInTheDocument()
  })
})
