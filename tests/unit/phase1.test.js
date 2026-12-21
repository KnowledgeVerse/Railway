import { beforeEach, describe, expect, it } from 'vitest';
import { getByRole, getByText, getAllByRole, getAllByText } from '@testing-library/dom';
import { bootstrapApp } from '../../js/main.js';
import { railwayStore } from '../../js/state/store.js';
import { getLocalTodayISO, isValidISODate } from '../../js/utils/date.js';

describe('Phase 1 Foundation & Architecture (HTML / CSS / JS)', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <div id="app-root" class="app-shell">
        <header id="app-header"></header>
        <main id="app-main">
          <section id="search-section"></section>
          <section id="dashboard-section"></section>
          <section id="planned-modules-section"></section>
        </main>
        <footer id="app-footer"></footer>
      </div>
    `;
    railwayStore.resetSession();
  });

  it('generates and validates local YYYY-MM-DD dates', () => {
    const sampleDate = new Date(2026, 11, 21, 12, 15, 0);
    expect(getLocalTodayISO(sampleDate)).toBe('2026-12-21');
    expect(isValidISODate('2026-12-21')).toBe(true);
    expect(isValidISODate('2026-02-30')).toBe(false);
    expect(isValidISODate('invalid')).toBe(false);
  });

  it('renders brand header, parent link, and empty dashboard prompt', () => {
    bootstrapApp(document);

    expect(getByRole(document.body, 'heading', { name: 'KV RAILWAY' })).toBeInTheDocument();
    const parentLinks = getAllByRole(document.body, 'link', {
      name: /THE KV WORLD|https:\/\/thekvworld\.com/i,
    });
    expect(parentLinks.length).toBeGreaterThan(0);
    expect(parentLinks[0]).toHaveAttribute('href', 'https://thekvworld.com');
    expect(
      getByText(document.body, /Ready to Inspect Reservation Charts/i)
    ).toBeInTheDocument();
  });

  it('toggles language between English and Hindi', () => {
    bootstrapApp(document);

    const langButton = getByRole(document.body, 'button', { name: /Language/i });
    langButton.click();

    expect(railwayStore.getState().language).toBe('hi');
    expect(
      getByText(document.body, /आरक्षण चार्ट देखने के लिए तैयार/i)
    ).toBeInTheDocument();
  });

  it('switches data mode between DEMO and LIVE', () => {
    bootstrapApp(document);

    const liveButton = getByRole(document.body, 'button', { name: 'LIVE' });
    liveButton.click();

    expect(railwayStore.getState().dataMode).toBe('LIVE');
    expect(getAllByText(document.body, /LIVE DATA/i).length).toBeGreaterThan(0);
  });
});
