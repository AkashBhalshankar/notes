import { Suspense, lazy } from 'react';
import { render, screen, waitFor, fireEvent, cleanup } from '@testing-library/react';
import { db } from '../db/db';
import { ErrorBoundary } from '../components/ErrorBoundary';

vi.mock('../features/pwa/pwa', () => ({ initPWA: () => {}, usePWA: () => ({}), isIOS: () => false, isStandalone: () => true, promptInstall: async () => {} }));

const Lazy = lazy(() => import('./App'));
const App = () => <Suspense fallback={null}><Lazy /></Suspense>;

beforeEach(async () => {
  cleanup();
  await db.delete(); await db.open();
  history.replaceState(null, '', '/');
  (window as unknown as { matchMedia: unknown }).matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
});

describe('smoke', { timeout: 30000 }, () => {
  it('first run shows 5-step tour that can be skipped, then never again', async () => {
    const { unmount } = render(<App />);
    expect(await screen.findByRole('dialog', { name: 'Welcome' }, { timeout: 20000 })).toBeTruthy();
    fireEvent.click(screen.getByText('Next'));
    fireEvent.click(screen.getByText('Next'));
    fireEvent.click(screen.getByText('Next'));
    fireEvent.click(screen.getByText('Next'));
    expect(screen.getByText('Get started')).toBeTruthy();
    fireEvent.click(screen.getByText('Skip'));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Welcome' })).toBeNull());
    expect((await db.settings.get('tourSeen'))?.value).toBe(true);
    unmount();
    render(<App />);
    await screen.findByRole('navigation', { name: 'Main' }, { timeout: 20000 });
    expect(screen.queryByRole('dialog', { name: 'Welcome' })).toBeNull();
  });

  it('navigates between main tabs and areas', async () => {
    await db.settings.put({ key: 'tourSeen', value: true });
    render(<App />);
    fireEvent.click((await screen.findAllByText('Today', {}, { timeout: 20000 }))[0]);
    await waitFor(() => expect(location.pathname).toBe('/today'));
    fireEvent.click(screen.getByLabelText('Areas'));
    expect((await screen.findAllByText('Money', {}, { timeout: 20000 }))[0]).toBeTruthy();
    fireEvent.click(screen.getAllByText('Money')[0]);
    expect(await screen.findByRole('heading', { name: /money/i }, { timeout: 20000 })).toBeTruthy();
  });

  it('error boundary shows fallback instead of blank screen', () => {
    const Bomb = () => { throw new Error('boom'); };
    const spy = console.error; console.error = () => {};
    render(<ErrorBoundary><Bomb /></ErrorBoundary>);
    console.error = spy;
    expect(screen.getByRole('alert').textContent).toContain('Your notes are safe');
  });
});
